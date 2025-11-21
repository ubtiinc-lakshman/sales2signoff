import uuid
from typing import List, Optional, Dict, Any
from datetime import datetime, date

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from app.db.session import get_session
from app.models.stage import Stage
from app.models.task import Task

router = APIRouter(prefix="/stages", tags=["stages"])

def _coerce_date_field(value: Any) -> Optional[date]:
    if value is None:
        return None
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, str):
        s = value.strip()
        if s == "":
            return None
        return date.fromisoformat(s)
    raise ValueError("Unsupported date value")

def _normalize_status(s: Optional[str]) -> str:
    return (s or "").strip().lower()

def compute_stage_progress(session: Session, stage_id: str) -> Dict[str, Any]:
    items = session.exec(select(Task).where(Task.stageId == stage_id)).all()
    total = len(items)
    if total == 0:
        return {"percent": 0, "total": 0, "completed": 0}

    completed = 0
    for t in items:
        st = _normalize_status(t.status or "")
        appr = _normalize_status(getattr(t, "approvalStatus", None) or "")
        if st in ("completed", "done", "closed", "finished") or appr == "approved":
            completed += 1

    percent = int(round((completed / total) * 100)) if total else 0

    return {
        "percent": percent,
        "total": total,
        "completed": completed,
        # ← NO "status" field anymore!
    }

@router.get("/by-project/{project_id}", response_model=List[Stage])
def list_stages(project_id: str, session: Session = Depends(get_session)):
    stages = session.exec(
        select(Stage)
        .where(Stage.projectId == project_id)
        .order_by(Stage.order)
    ).all()
    return stages

@router.post("/", response_model=Stage)
def create_stage(stage: Stage, session: Session = Depends(get_session)):
    if not stage.id:
        stage.id = str(uuid.uuid4())
    stage.startDate = _coerce_date_field(stage.startDate)
    stage.endDate = _coerce_date_field(stage.endDate)
    stage.createdAt = datetime.utcnow()
    stage.updatedAt = datetime.utcnow()

    session.add(stage)
    session.commit()
    session.refresh(stage)
    return stage

@router.put("/{stage_id}", response_model=Stage)
def update_stage(stage_id: str, updated: Stage, session: Session = Depends(get_session)):
    db_stage = session.get(Stage, stage_id)
    if not db_stage:
        raise HTTPException(404, "Stage not found")

    old_status = db_stage.status or "Not Started"
    update_data = updated.dict(exclude_unset=True)
    new_status = update_data.get("status", old_status)

    # FORCE EXACT STATUS VALUES
    status_map = {
        "not started": "Not Started",
        "in progress": "In Progress",
        "completed": "Completed",
        "closed": "Closed",
    }
    normalized_new = status_map.get(new_status.lower().replace("_", " "), new_status)
    
    # AUTO-ADVANCE + FORCE 100%
    if normalized_new == "Completed" and old_status != "Completed":
        db_stage.status = "Completed"
        db_stage.progress = 100

        # Activate next stage
        next_stage = session.exec(
            select(Stage)
            .where(Stage.projectId == db_stage.projectId)
            .where(Stage.order == db_stage.order + 1)
        ).first()
        if next_stage:
            next_stage.status = "In Progress"
            session.add(next_stage)

    elif normalized_new == "In Progress" and old_status != "In Progress":
        db_stage.status = "In Progress"
        # Deactivate others
        others = session.exec(
            select(Stage)
            .where(Stage.projectId == db_stage.projectId)
            .where(Stage.status == "In Progress")
            .where(Stage.id != db_stage.id)
        ).all()
        for s in others:
            s.status = "Not Started"
            session.add(s)
    else:
        db_stage.status = normalized_new

    # Apply other fields
    for key, value in update_data.items():
        if key not in ["id", "projectId", "createdAt", "status"]:
            if key in ["startDate", "endDate"]:
                value = _coerce_date_field(value)
            setattr(db_stage, key, value)

    db_stage.updatedAt = datetime.utcnow()
    session.add(db_stage)
    session.commit()
    session.refresh(db_stage)
    return db_stage

@router.delete("/{stage_id}")
def delete_stage(stage_id: str, session: Session = Depends(get_session)):
    db = session.get(Stage, stage_id)
    if not db:
        raise HTTPException(status_code=404, detail="Stage not found")
    session.delete(db)
    session.commit()
    return {"message": "Stage deleted"}

@router.post("/{stage_id}/recalc", response_model=Stage)
def recalc_stage(stage_id: str, session: Session = Depends(get_session)):
    stage = session.get(Stage, stage_id)
    if not stage:
        raise HTTPException(status_code=404, detail="Stage not found")

    stats = compute_stage_progress(session, stage_id)
    stage.progress = stats["percent"]
    if stats["total"] > 0 and stats["completed"] == stats["total"]:
        stage.status = "Completed"
    stage.updatedAt = datetime.utcnow()
    session.add(stage)
    session.commit()
    session.refresh(stage)
    return stage
# ADD THIS at the end of stages.py if not already present
@router.get("/", response_model=List[Stage])
def get_all_stages(session: Session = Depends(get_session)):
    """Return ALL stages from all projects — used by dashboard"""
    stages = session.exec(select(Stage)).all()
    
    # Convert date fields to ISO strings for frontend compatibility
    for stage in stages:
        for field in ["startDate", "endDate"]:
            val = getattr(stage, field, None)
            if val and hasattr(val, "isoformat"):
                setattr(stage, field, val.isoformat())
    
    return stages