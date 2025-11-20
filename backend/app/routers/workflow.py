# app/routers/workflow.py
import uuid, json
from datetime import datetime
from typing import Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from app.db.session import get_session
from app.models.workflow_item import WorkflowItem
from app.models.workflow_update import WorkflowUpdate
from app.models.project import Project
from app.models.audit_log import AuditLog

router = APIRouter(prefix="/workflow", tags=["workflow"])

# -------------------------
# Safe helpers
# -------------------------
def safe_json(val):
    try:
        return json.dumps(val)
    except Exception:
        return "[]"

def safe_parse(val):
    if not val:
        return []
    if isinstance(val, str):
        try:
            return json.loads(val)
        except Exception:
            return []
    return val

def is_approved_status(s: Optional[str]) -> bool:
    if not s:
        return False
    return s.strip().lower() in ("approved", "approve", "accepted", "approved_by_pm", "completed")

# -------------------------
# Progress computation / persistence utilities
# -------------------------
def compute_project_percent(project_id: str, session: Session) -> int:
    """
    Compute overall project progress as mean of stage percentages.
    Stages are WorkflowUpdate rows with projectId == project_id.
    Each stage percent is derived from WorkflowItem rows with entityType == 'stage' and entityId == stage.id.
    Returns integer percentage 0-100.
    """
    stages = session.exec(select(WorkflowUpdate).where(WorkflowUpdate.projectId == project_id)).all()
    if not stages:
        return 0

    stage_pcts: List[float] = []
    for st in stages:
        items = session.exec(
            select(WorkflowItem).where(
                WorkflowItem.entityType == "stage",
                WorkflowItem.entityId == st.id
            )
        ).all()
        total = len(items)
        if total == 0:
            stage_pcts.append(0.0)
            continue

        completed = sum(1 for i in items if is_approved_status(getattr(i, "approvalStatus", "")))
        pct = (completed / total) * 100.0
        stage_pcts.append(round(pct, 3))

    overall = int(round(sum(stage_pcts) / len(stage_pcts))) if stage_pcts else 0
    overall = max(0, min(100, overall))
    return overall

def persist_project_progress(project_id: str, session: Session):
    """
    Compute and persist Project.progress. Safe to call after changes.
    """
    try:
        percent = compute_project_percent(project_id, session)
        proj = session.get(Project, project_id)
        if proj:
            proj.progress = int(percent)
            session.add(proj)
            session.commit()
    except Exception as e:
        # Log but do not raise to avoid breaking caller flows
        print("persist_project_progress error:", e)

# -------------------------
# Existing workflow item action logic (adapted)
# -------------------------
def workflow_item_action(item_id: str, payload: dict, session: Session):
    item = session.get(WorkflowItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Workflow item not found")

    action = payload.get("action")
    if not action:
        raise HTTPException(status_code=400, detail="Action is required")

    act = action.lower()
    if act in ("approve", "approved"):
        item.approvalStatus = "approved"
    elif act in ("reject", "rejected"):
        item.approvalStatus = "rejected"
    elif act in ("rework", "request_rework", "rework_required", "in_progress", "in-progress"):
        item.approvalStatus = "rework"
    else:
        item.approvalStatus = action

    item.approvedBy = payload.get("userName") or payload.get("userId")
    item.approvalDate = datetime.utcnow().date()

    if payload.get("remarks"):
        item.remarks = payload.get("remarks")
    if payload.get("attachments"):
        item.attachments = safe_json(payload.get("attachments"))

    session.add(item)

    # create audit log
    audit = AuditLog(
        id=str(uuid.uuid4()),
        action=action,
        user=payload.get("userName") or "",
        userId=payload.get("userId") or "",
        projectId=None,
        resourceType=f"workflow_item:{item.entityType}",
        timestamp=datetime.utcnow(),
        details=json.dumps(payload),
    )
    session.add(audit)
    session.commit()
    session.refresh(item)

    item.attachments = safe_parse(item.attachments)
    return item

# -------------------------
# Public routes: upsert + action-by-entity (calls action and persists progress)
# -------------------------
@router.post("/action-by-entity")
def workflow_action_by_entity(payload: dict, session: Session = Depends(get_session)):
    """
    Upsert a WorkflowItem by entityType/entityId and apply an action.
    If payload includes projectId, persist project.progress after action.
    """
    entityType = payload.get("entityType")
    entityId = payload.get("entityId")
    action = payload.get("action")
    if not entityType or not entityId or not action:
        raise HTTPException(status_code=400, detail="entityType, entityId and action are required")

    stmt = select(WorkflowItem).where(
        WorkflowItem.entityType == entityType,
        WorkflowItem.entityId == entityId
    )
    existing = session.exec(stmt).first()
    if existing is None:
        existing = WorkflowItem(
            id=str(uuid.uuid4()),
            entityType=entityType,
            entityId=entityId,
            entityName=payload.get("entityName") or entityId,
            approvalStatus="awaiting",
            remarks=payload.get("remarks"),
            attachments=safe_json(payload.get("attachments") or []),
        )
        session.add(existing)
        session.commit()
        session.refresh(existing)

    # Perform action on the item
    result = workflow_item_action(existing.id, payload, session)

    # Persist project progress if projectId provided in payload (preferred)
    project_id = payload.get("projectId") or payload.get("project_id")
    if project_id:
        try:
            persist_project_progress(project_id, session)
        except Exception:
            pass
    else:
        # Optionally attempt to infer projectId from a WorkflowUpdate if entityType == "stage"
        if entityType == "stage":
            # find a WorkflowUpdate with id == entityId and use its projectId
            upd = session.get(WorkflowUpdate, entityId)
            if upd and getattr(upd, "projectId", None):
                try:
                    persist_project_progress(upd.projectId, session)
                except Exception:
                    pass

    return result

# -------------------------
# WorkflowItem CRUD endpoints
# -------------------------
@router.get("/items", response_model=List[WorkflowItem])
def list_items(session: Session = Depends(get_session)):
    rows = session.exec(select(WorkflowItem)).all()
    for r in rows:
        r.attachments = safe_parse(r.attachments)
    return rows

@router.get("/items/{item_id}", response_model=WorkflowItem)
def get_item(item_id: str, session: Session = Depends(get_session)):
    item = session.get(WorkflowItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Workflow item not found")
    item.attachments = safe_parse(item.attachments)
    return item

# -------------------------
# WorkflowUpdate (stages) CRUD - persist project progress on changes
# -------------------------
@router.get("/updates", response_model=List[WorkflowUpdate])
def list_updates(session: Session = Depends(get_session)):
    return session.exec(select(WorkflowUpdate)).all()

@router.post("/updates", response_model=WorkflowUpdate)
def create_update(update: WorkflowUpdate, session: Session = Depends(get_session)):
    update.id = str(uuid.uuid4())
    update.createdAt = datetime.utcnow()
    session.add(update)
    session.commit()
    session.refresh(update)
    if getattr(update, "projectId", None):
        # persist progress (may be zero initially)
        persist_project_progress(update.projectId, session)
    return update

@router.put("/updates/{update_id}", response_model=WorkflowUpdate)
def update_update(update_id: str, updated: WorkflowUpdate, session: Session = Depends(get_session)):
    db_update = session.get(WorkflowUpdate, update_id)
    if not db_update:
        raise HTTPException(status_code=404, detail="Workflow update not found")

    update_data = updated.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_update, key, value)

    db_update.createdAt = getattr(db_update, "createdAt", None) or db_update.createdAt
    db_update.updatedAt = datetime.utcnow()
    session.add(db_update)
    session.commit()
    session.refresh(db_update)

    if getattr(db_update, "projectId", None):
        persist_project_progress(db_update.projectId, session)

    return db_update

@router.delete("/updates/{update_id}")
def delete_update(update_id: str, session: Session = Depends(get_session)):
    db_update = session.get(WorkflowUpdate, update_id)
    if not db_update:
        raise HTTPException(status_code=404, detail="Workflow update not found")
    project_id = getattr(db_update, "projectId", None)
    session.delete(db_update)
    session.commit()
    if project_id:
        persist_project_progress(project_id, session)
    return {"message": "Workflow update deleted"}

# -------------------------
# Progress endpoints (robust)
# -------------------------
@router.get("/progress/stage/{update_id}")
def stage_progress(update_id: str, session: Session = Depends(get_session)) -> Dict:
    """
    Compute stage progress using WorkflowItem as tasks:
    - entityType='stage' and entityId==update_id
    - returns integer percentage and metadata
    """
    items = session.exec(
        select(WorkflowItem).where(
            WorkflowItem.entityType == "stage",
            WorkflowItem.entityId == update_id
        )
    ).all()

    total = len(items)
    completed = 0
    est_hours = 0.0
    act_hours = 0.0

    for i in items:
        if is_approved_status(getattr(i, "approvalStatus", "")):
            completed += 1
        payload = safe_parse(getattr(i, "attachments", None))
        if isinstance(payload, list):
            for att in payload:
                if not isinstance(att, dict):
                    continue
                try:
                    est_hours += float(att.get("estimatedHours", 0) or 0)
                except Exception:
                    pass
                try:
                    act_hours += float(att.get("actualHours", 0) or 0)
                except Exception:
                    pass

    pct = (completed / total) * 100.0 if total else 0.0
    return {
        "percentage": int(round(pct)),
        "tasksTotal": total,
        "tasksCompleted": completed,
        "estimatedHours": est_hours,
        "actualHours": act_hours,
    }

@router.get("/progress/project/{project_id}")
def project_workflow_progress(project_id: str, session: Session = Depends(get_session)) -> Dict:
    """
    Overall workflow progress for a project (integer percentage).
    """
    stages = session.exec(
        select(WorkflowUpdate).where(WorkflowUpdate.projectId == project_id)
    ).all()

    if not stages:
        return {"percentage": 0, "stagesTotal": 0, "stagesCompleted": 0}

    stage_pcts: List[float] = []
    completed_stages = 0

    for st in stages:
        items = session.exec(
            select(WorkflowItem).where(
                WorkflowItem.entityType == "stage",
                WorkflowItem.entityId == st.id
            )
        ).all()
        total = len(items)
        completed = sum(1 for i in items if is_approved_status(getattr(i, "approvalStatus", "")))
        pct = (completed / total) * 100.0 if total else 0.0
        pct_rounded = round(pct, 3)
        stage_pcts.append(pct_rounded)
        if pct_rounded >= 99.999:
            completed_stages += 1

    overall = int(round(sum(stage_pcts) / len(stage_pcts))) if stage_pcts else 0

    # Optionally persist the computed percent into Project.progress. Uncomment if desired:
    # try:
    #     proj = session.get(Project, project_id)
    #     if proj:
    #         proj.progress = overall
    #         session.add(proj)
    #         session.commit()
    # except Exception as e:
    #     print("Could not persist project progress:", e)

    return {
        "percentage": overall,
        "stagesTotal": len(stages),
        "stagesCompleted": completed_stages,
    }
