# app/routers/tasks.py
import os
import uuid
from typing import List, Optional, Any, Dict
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Body, status
from fastapi.responses import FileResponse, RedirectResponse
from pydantic import BaseModel, Field
from sqlmodel import Session, select

from app.db.session import get_session
from app.models.task import Task
from app.models.stage import Stage
from app.models.document import Document
from app.models.document_link import DocumentLink
from app.utils.sync_actual_hours import sync_project_actual_hours  # ← ADDED

router = APIRouter(prefix="/tasks", tags=["tasks"])

UPLOAD_DIR = os.environ.get("UPLOAD_DIR", "uploads")
PUBLIC_URL_PREFIX = os.environ.get("PUBLIC_URL_PREFIX", "/static/uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)


def _normalize_status(s: Optional[str]) -> str:
    return (s or "").strip().lower()

def compute_stage_progress(session: Session, stage_id: str) -> Dict[str, Any]:
    items = session.exec(select(Task).where(Task.stageId == stage_id)).all()
    total = len(items)
    if total == 0:
        return {"percent": 0, "total": 0, "completed": 0}

    completed = 0
    for t in items:
        st = _normalize_status(getattr(t, "status", None))
        appr = _normalize_status(getattr(t, "approvalStatus", None))
        if st in ("completed", "done", "closed", "finished") or appr == "approved":
            completed += 1

    percent = int(round((completed / total) * 100)) if total else 0

    return {
        "percent": percent,
        "total": total,
        "completed": completed,
    }

class TaskCreate(BaseModel):
    name: Optional[str] = None
    title: Optional[str] = None
    stageId: Optional[str] = Field(None, alias="stageId")
    projectId: Optional[str] = Field(None, alias="projectId")
    estimatedHours: Optional[float] = None
    actualHours: Optional[float] = None
    status: Optional[str] = "not_started"


@router.get("/by-stage/{stage_id}", response_model=List[Task])
def list_tasks(stage_id: str, session: Session = Depends(get_session)):
    return session.exec(select(Task).where(Task.stageId == stage_id)).all()


@router.post("/", response_model=Task, status_code=status.HTTP_201_CREATED)
def create_task(payload: TaskCreate = Body(...), session: Session = Depends(get_session)):
    if not payload.stageId:
        raise HTTPException(status_code=400, detail="stageId is required to create a task")

    stage = session.get(Stage, payload.stageId)
    if not stage:
        raise HTTPException(status_code=400, detail="stage not found")

    canonical_name = (payload.name or payload.title or "").strip() or None

    task = Task(
        id=str(uuid.uuid4()),
        name=canonical_name,
        title=(payload.title or "").strip() if hasattr(Task, "title") else None,
        stageId=payload.stageId,
        projectId=payload.projectId,
        estimatedHours=payload.estimatedHours,
        actualHours=payload.actualHours,
        status=(payload.status or "not_started"),
        createdAt=datetime.utcnow(),
        updatedAt=datetime.utcnow(),
    )

    session.add(task)
    session.commit()
    session.refresh(task)

    # RECALC STAGE PROGRESS
    try:
        if task.stageId:
            stats = compute_stage_progress(session, task.stageId)
            st = session.get(Stage, task.stageId)
            if st:
                st.progress = stats["percent"]
                st.updatedAt = datetime.utcnow()
                session.add(st)
                session.commit()
    except Exception as e:
        print("[tasks.create] recalc failed:", e)

    # AUTO SYNC PROJECT ACTUAL HOURS
    if task.projectId:
        sync_project_actual_hours(session, task.projectId)

    return task


@router.put("/{task_id}", response_model=Task)
def update_task(task_id: str, updated: Task, session: Session = Depends(get_session)):
    db = session.get(Task, task_id)
    if not db:
        raise HTTPException(status_code=404, detail="Task not found")

    data = updated.dict(exclude_unset=True)
    old_stage_id = db.stageId

    if "stageId" in data:
        new_stage_id = data.get("stageId")
        if not new_stage_id:
            raise HTTPException(status_code=400, detail="stageId cannot be empty")
        if not session.get(Stage, new_stage_id):
            raise HTTPException(status_code=400, detail="stage not found")

    for k, v in data.items():
        setattr(db, k, v)

    db.updatedAt = datetime.utcnow()
    session.add(db)
    session.commit()
    session.refresh(db)

    # RECALC BOTH STAGES
    try:
        if db.stageId:
            stats = compute_stage_progress(session, db.stageId)
            st = session.get(Stage, db.stageId)
            if st:
                st.progress = stats["percent"]
                st.updatedAt = datetime.utcnow()
                session.add(st)
                session.commit()
        if old_stage_id and old_stage_id != db.stageId:
            stats_old = compute_stage_progress(session, old_stage_id)
            st_old = session.get(Stage, old_stage_id)
            if st_old:
                st_old.progress = stats_old["percent"]
                st_old.status = stats_old["status"]
                st_old.updatedAt = datetime.utcnow()
                session.add(st_old)
                session.commit()
    except Exception as e:
        print("[tasks.update] recalc failed:", e)

    # AUTO SYNC PROJECT ACTUAL HOURS
    if db.projectId:
        sync_project_actual_hours(session, db.projectId)

    return db


@router.delete("/{task_id}")
def delete_task(task_id: str, session: Session = Depends(get_session)):
    db = session.get(Task, task_id)
    if not db:
        raise HTTPException(status_code=404, detail="Task not found")

    stage_id = getattr(db, "stageId", None)
    project_id = db.projectId  # Save before delete

    session.delete(db)
    session.commit()

    # RECALC STAGE PROGRESS
    try:
        if stage_id:
            stats = compute_stage_progress(session, stage_id)
            st = session.get(Stage, stage_id)
            if st:
                st.progress = stats["percent"]
                st.updatedAt = datetime.utcnow()
                session.add(st)
                session.commit()
    except Exception as e:
        print("[tasks.delete] recalc failed:", e)

    # AUTO SYNC PROJECT ACTUAL HOURS AFTER DELETE
    if project_id:
        sync_project_actual_hours(session, project_id)

    return {"ok": True}


@router.put("/{task_id}/complete", response_model=Task)
def complete_task(task_id: str, session: Session = Depends(get_session)):
    db = session.get(Task, task_id)
    if not db:
        raise HTTPException(status_code=404, detail="Task not found")

    db.status = "completed"
    db.updatedAt = datetime.utcnow()
    session.add(db)
    session.commit()
    session.refresh(db)

    # RECALC STAGE PROGRESS
    try:
        if db.stageId:
            stats = compute_stage_progress(session, db.stageId)
            st = session.get(Stage, db.stageId)
            if st:
                st.progress = stats["percent"]
                st.updatedAt = datetime.utcnow()
                session.add(st)
                session.commit()
    except Exception as e:
        print("[tasks.complete] recalc failed:", e)

    # AUTO SYNC PROJECT ACTUAL HOURS
    if db.projectId:
        sync_project_actual_hours(session, db.projectId)

    return db


# All other endpoints below remain unchanged...
@router.post("/{task_id}/documents")
def upload_task_document(task_id: str, file: UploadFile = File(...), session: Session = Depends(get_session)):
    task = session.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    ext = os.path.splitext(file.filename)[1]
    doc_id = str(uuid.uuid4())
    stored = f"{doc_id}{ext}"
    path = os.path.join(UPLOAD_DIR, stored)
    with open(path, "wb") as f:
        f.write(file.file.read())

    doc = Document(
        id=doc_id,
        projectId=task.projectId,
        name=file.filename,
        type=file.content_type or "application/octet-stream",
        size=None,
        uploadedAt=datetime.utcnow(),
        uploadedBy=None,
        tags=None,
        storedFilename=stored,
    )
    session.add(doc)
    session.commit()
    session.refresh(doc)

    link = DocumentLink(
        id=str(uuid.uuid4()),
        resourceType="task",
        resourceId=task_id,
        documentId=doc_id,
        createdAt=datetime.utcnow(),
    )
    session.add(link)
    session.commit()

    return {"id": doc_id, "name": file.filename, "url": f"{PUBLIC_URL_PREFIX}/{stored}"}


@router.get("/{task_id}/documents")
def list_task_documents(task_id: str, session: Session = Depends(get_session)):
    links = session.exec(
        select(DocumentLink).where((DocumentLink.resourceType == "task") & (DocumentLink.resourceId == task_id))
    ).all()
    doc_ids = [l.documentId for l in links]
    if not doc_ids:
        return []
    docs = session.exec(select(Document).where(Document.id.in_(doc_ids))).all()
    return [
        {
            "id": d.id,
            "name": d.name,
            "type": d.type,
            "url": f"{PUBLIC_URL_PREFIX}/{d.storedFilename}" if d.storedFilename else None,
        }
        for d in docs
    ]


@router.get("/{task_id}", response_model=Task)
def get_task(task_id: str, session: Session = Depends(get_session)):
    db = session.get(Task, task_id)
    if not db:
        raise HTTPException(status_code=404, detail="Task not found")
    return db


@router.put("/{task_id}", response_model=Task)
def update_task_put(task_id: str, updated: Task, session: Session = Depends(get_session)):
    db = session.get(Task, task_id)
    if not db:
        raise HTTPException(status_code=404, detail="Task not found")

    data: Dict[str, Any] = updated.dict(exclude_unset=True)
    old_stage_id = db.stageId

    if "stageId" in data:
        new_stage_id = data.get("stageId")
        if not new_stage_id:
            raise HTTPException(status_code=400, detail="stageId cannot be empty")
        if not session.get(Stage, new_stage_id):
            raise HTTPException(status_code=400, detail="stage not found")

    for k, v in data.items():
        setattr(db, k, v)

    db.updatedAt = datetime.utcnow()
    session.add(db)
    session.commit()
    session.refresh(db)

    try:
        if db.stageId:
            stats = compute_stage_progress(session, db.stageId)
            st = session.get(Stage, db.stageId)
            if st:
                st.progress = stats["percent"]
                st.updatedAt = datetime.utcnow()
                session.add(st)
                session.commit()
        if old_stage_id and old_stage_id != db.stageId:
            stats_old = compute_stage_progress(session, old_stage_id)
            st_old = session.get(Stage, old_stage_id)
            if st_old:
                st_old.progress = stats_old["percent"]
                st_old.status = stats_old["status"]
                st_old.updatedAt = datetime.utcnow()
                session.add(st_old)
                session.commit()
    except Exception as e:
        print("[tasks.update_put] recalc failed:", e)

    # AUTO SYNC PROJECT ACTUAL HOURS
    if db.projectId:
        sync_project_actual_hours(session, db.projectId)

    return db

# ADD THIS at the end of tasks.py
@router.get("/", response_model=List[Task])
def get_all_tasks(session: Session = Depends(get_session)):
    """Return ALL tasks from all projects — used by dashboard for actual hours calculation"""
    tasks = session.exec(select(Task)).all()
    return tasks