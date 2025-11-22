# app/routers/projects.py
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select, desc
from typing import List
from datetime import datetime
import uuid

from app.db.session import get_session
from app.models.project import Project
from app.models.stage import Stage
# from app.utils.sync_actual_hours import sync_project_actual_hours 

router = APIRouter(prefix="/projects", tags=["projects"])

# 8 canonical stages in exact order
CANONICAL_STAGES = [
    ("lead_initial_call", "Lead & Initial Call"),
    ("proposal", "Proposal"),
    ("nda", "NDA"),
    ("assessment", "Assessment"),
    ("poc_pilot", "POC / Pilot"),
    ("project_implementation", "Project Implementation"),
    ("sign_off", "Sign-Off"),
    ("po_raise", "PO Raise"),
]

def generate_project_id(session: Session) -> str:
    stmt = select(Project).order_by(desc(Project.createdAt)).limit(1)
    last_project = session.exec(stmt).first()
    if not last_project or not str(last_project.id).startswith("proj-"):
        return "proj-1"
    try:
        last_num = int(last_project.id.split("-")[1])
        return f"proj-{last_num + 1}"
    except Exception:
        return "proj-1"

def parse_date_field(val):
    from datetime import datetime
    if isinstance(val, str) and val.strip():
        try:
            return datetime.strptime(val, "%Y-%m-%d").date()
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid date format, expected YYYY-MM-DD")
    return None

def parse_dt(val):
    from datetime import datetime
    if isinstance(val, str) and val.strip():
        try:
            return datetime.fromisoformat(val)
        except Exception:
            return None
    return None

def parse_float(val):
    if val is None or (isinstance(val, str) and not val.strip()):
        return None
    try:
        return float(val)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid number format")


# GET ALL PROJECTS — actualHours comes automatically!
@router.get("/", response_model=List[Project])
def get_projects(session: Session = Depends(get_session)):
    return session.exec(select(Project)).all()


# GET SINGLE PROJECT — actualHours is already there!
@router.get("/", response_model=List[Project])
def get_projects(session: Session = Depends(get_session)):
    projects = session.exec(select(Project)).all()

    for project in projects:
        # -------------------------------------------------
        # 1. Inject current stage (the one with status = "In Progress")
        # -------------------------------------------------
        active_stage = session.exec(
            select(Stage)
            .where(
                Stage.projectId == project.id,
                Stage.status == "In Progress"
            )
            .order_by(Stage.order)
        ).first()

        if active_stage:
            # Use blockKey if exists (canonical), otherwise fallback to name
            stage_key = (active_stage.blockKey or active_stage.name or "").strip()
            stage_key = stage_key.lower().replace(" ", "_").replace("&", "").replace("/", "_")
            project.stage = stage_key  # ← This is what your frontend expects!
        else:
            # No active stage → check if completed or not started
            completed = session.exec(
                select(Stage).where(
                    Stage.projectId == project.id, 
                    Stage.status == "Completed"
                )
            ).first()
            project.stage = "signed_off" if completed else "not_started"

        # -------------------------------------------------
        # 2. Convert dates to ISO string (so frontend comparison works)
        # -------------------------------------------------
        for field in ["startDate", "endDate", "actualEndDate"]:
            val = getattr(project, field, None)
            if val and hasattr(val, "isoformat"):
                setattr(project, field, val.isoformat())

        # -------------------------------------------------
        # 3. Ensure actualHours is always a number (not None)
        # -------------------------------------------------
        if project.actualHours is None:
            project.actualHours = 0.0

    return projects


# DEDICATED ENDPOINT — ONLY IF YOU WANT (optional but useful)
# @router.get("/{project_id}/actual-hours")
# def get_actual_hours(project_id: str, session: Session = Depends(get_session)):
#     project = session.get(Project, project_id)
#     if not project:
#         raise HTTPException(status_code=404, detail="Project not found")
#     return {
#         "projectId": project_id,
#         "estimatedHours": project.estimatedHours or 0,
#         "actualHours": round(project.actualHours or 0.0, 2),
#         "variance": round((project.actualHours or 0.0) - (project.estimatedHours or 0), 2),
#         "overBudget": (project.actualHours or 0) > (project.estimatedHours or 0)
#     }

# @router.post("/{project_id}/recalc-actual-hours")
# def recalc_actual_hours(project_id: str, session: Session = Depends(get_session)):
#     project = session.get(Project, project_id)
#     if not project:
#         raise HTTPException(status_code=404, detail="Project not found")
#     # sync_project_actual_hours(session, project_id)
#     return {"status": "recalculated", "projectId": project_id, "actualHours": project.actualHours}


@router.post("/", response_model=Project)
def create_project(project: Project, session: Session = Depends(get_session)):
    # 1. Generate project ID
    project.id = generate_project_id(session)

    # 2. Parse incoming fields
    project.startDate = parse_date_field(project.startDate)
    project.endDate = parse_date_field(project.endDate)
    project.actualEndDate = parse_date_field(project.actualEndDate)
    project.createdAt = parse_dt(project.createdAt) or datetime.utcnow()
    project.updatedAt = parse_dt(project.updatedAt) or datetime.utcnow()
    project.estimatedHours = parse_float(project.estimatedHours)
    project.estimatedCost = parse_float(project.estimatedCost)

    if project.progress is None:
        project.progress = 0
    if project.actualHours is None:
        project.actualHours = 0.0

    # 3. Save project first
    session.add(project)
    session.commit()
    session.refresh(project)

    # 4. CREATE STAGES ONLY IF THEY DON'T ALREADY EXIST
    # This is the CRITICAL fix — prevents duplicates forever
    existing_count = session.exec(
        select(Stage).where(Stage.projectId == project.id)
    ).first()

    if not existing_count:  # ← Only create if zero stages exist
        now = datetime.utcnow()
        for idx, (key, label) in enumerate(CANONICAL_STAGES, start=1):
            status = "In Progress" if idx == 1 else "Disabled"
            stage = Stage(
                id=str(uuid.uuid4()),
                projectId=project.id,
                blockKey=key,
                name=label,
                order=idx,
                status=status,
                progress=0,
                createdAt=now,
                updatedAt=now,
            )
            session.add(stage)
        session.commit()
        print(f"Created 8 canonical stages for project {project.id}")
    else:
        print(f"Stages already exist for project {project.id} — skipping creation")

    # 5. Final cleanup (optional but safe)
    project.actualHours = 0.0
    session.add(project)
    session.commit()

    return project

@router.put("/{project_id}", response_model=Project)
def update_project(project_id: str, updated: Project, session: Session = Depends(get_session)):
    db_project = session.get(Project, project_id)
    if not db_project:
        raise HTTPException(status_code=404, detail="Project not found")

    update_data = updated.dict(exclude_unset=True)

    for field in ["startDate", "endDate", "actualEndDate"]:
        if field in update_data:
            update_data[field] = parse_date_field(update_data[field])
    for field in ["createdAt", "updatedAt"]:
        if field in update_data:
            update_data[field] = parse_dt(update_data[field])
    for field in ["estimatedHours", "estimatedCost"]:
        if field in update_data:
            update_data[field] = parse_float(update_data[field])

    for key, value in update_data.items():
        setattr(db_project, key, value)

    db_project.updatedAt = datetime.utcnow()
    session.add(db_project)
    session.commit()
    session.refresh(db_project)
    return db_project


@router.delete("/{project_id}")
def delete_project(project_id: str, session: Session = Depends(get_session)):
    db_project = session.get(Project, project_id)
    if not db_project:
        raise HTTPException(status_code=404, detail="Project not found")
    session.delete(db_project)
    session.commit()
    return {"message": "Project deleted"}


@router.get("/{project_id}/progress")
def get_project_progress(project_id: str, session: Session = Depends(get_session)):
    project = session.get(Project, project_id)
    if not project:
        raise HTTPException(404, "Project not found")

    stages = session.exec(
        select(Stage).where(Stage.projectId == project_id).order_by(Stage.order)
    ).all()

    if not stages:
        return {"progress": 0, "stageCount": 0}

    total_progress = sum(stage.progress or 0 for stage in stages)
    avg_progress = round(total_progress / len(stages))

    return {
        "progress": avg_progress,
        "stageCount": len(stages),
        "stages": [
            {"name": s.name, "progress": s.progress or 0, "status": s.status}
            for s in stages
        ]
    }