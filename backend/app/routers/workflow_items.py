# app/routers/workflow_items.py
import os
import uuid
import json
from typing import Optional, List
from datetime import datetime, date

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from fastapi.responses import JSONResponse
from sqlmodel import Session, select

from app.db.session import get_session
from app.models.workflow_item import WorkflowItem
from app.models.document import Document
from app.models.audit_log import AuditLog

router = APIRouter(prefix="/workflow_items", tags=["workflow_items"])

UPLOAD_DIR = os.environ.get("UPLOAD_DIR", "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)


@router.post("/documents/")
def upload_document(file: UploadFile = File(...), projectId: Optional[str] = Form(None), session: Session = Depends(get_session)):
    # save file to disk (adjust to S3 or other storage as needed)
    ext = os.path.splitext(file.filename)[1]
    doc_id = str(uuid.uuid4())
    filename = f"{doc_id}{ext}"
    path = os.path.join(UPLOAD_DIR, filename)
    with open(path, "wb") as f:
        f.write(file.file.read())
    url = f"/static/uploads/{filename}"  # serve via static mount in real app

    # create Document row
    doc = Document(id=doc_id, projectId=projectId or "", name=file.filename, type=file.content_type or "application/octet-stream", size=None, uploadedAt=datetime.utcnow(), uploadedBy=None, tags=None)
    session.add(doc)
    session.commit()
    session.refresh(doc)
    return {"id": doc_id, "name": file.filename, "url": url}


@router.get("/", response_model=List[WorkflowItem])
def list_workflow_items(session: Session = Depends(get_session)):
    stmt = select(WorkflowItem)
    rows = session.exec(stmt).all()
    # ensure attachments returned as list not JSON string
    for r in rows:
        if r.attachments and isinstance(r.attachments, str):
            try:
                r.attachments = json.loads(r.attachments)
            except Exception:
                r.attachments = []
    return rows


@router.get("/{wf_id}", response_model=WorkflowItem)
def get_workflow_item(wf_id: str, session: Session = Depends(get_session)):
    item = session.get(WorkflowItem, wf_id)
    if not item:
        raise HTTPException(status_code=404, detail="Workflow item not found")
    if item.attachments and isinstance(item.attachments, str):
        try:
            item.attachments = json.loads(item.attachments)
        except Exception:
            item.attachments = []
    return item


class ActionPayloadModel:
    # minimal validation here; you can use Pydantic models instead
    action: str
    remarks: Optional[str] = None
    userId: Optional[str] = None
    userName: Optional[str] = None
    attachments: Optional[List[dict]] = None


@router.post("/{wf_id}/action")
def workflow_item_action(wf_id: str, payload: dict, session: Session = Depends(get_session)):
    # payload expected: action, remarks?, userId?, userName?, attachments?
    item = session.get(WorkflowItem, wf_id)
    if not item:
        raise HTTPException(status_code=404, detail="Workflow item not found")

    action = payload.get("action")
    if not action:
        raise HTTPException(status_code=400, detail="action required")

    now_date = datetime.utcnow().date()
    if action in ("approve", "approved"):
        item.approvalStatus = "approved"
        item.approvedBy = payload.get("userName") or payload.get("userId")
        item.approvalDate = now_date
    elif action in ("reject", "rejected"):
        item.approvalStatus = "rejected"
        item.approvedBy = payload.get("userName") or payload.get("userId")
        item.approvalDate = now_date
    elif action in ("rework", "request_rework"):
        item.approvalStatus = "rework"
        item.approvedBy = payload.get("userName") or payload.get("userId")
        item.approvalDate = now_date
    else:
        raise HTTPException(status_code=400, detail="Unknown action")

    if payload.get("remarks"):
        item.remarks = payload.get("remarks")
    if payload.get("attachments"):
        try:
            item.attachments = json.dumps(payload.get("attachments"))
        except Exception:
            item.attachments = str(payload.get("attachments"))

    session.add(item)
    # create audit log
    audit = AuditLog(id=str(uuid.uuid4()), action=action, user=payload.get("userName") or "", userId=payload.get("userId") or "", projectId=None, resourceType=f"workflow_item:{item.entityType}", timestamp=datetime.utcnow(), details=json.dumps(payload))
    session.add(audit)
    session.commit()
    session.refresh(item)
    if item.attachments and isinstance(item.attachments, str):
        try:
            item.attachments = json.loads(item.attachments)
        except Exception:
            item.attachments = []
    return item


@router.post("/action-by-entity")
def workflow_action_by_entity(payload: dict, session: Session = Depends(get_session)):
    # payload: entityType, entityId, action, remarks?, userId?, userName?, attachments?
    entityType = payload.get("entityType")
    entityId = payload.get("entityId")
    action = payload.get("action")
    if not entityType or not entityId or not action:
        raise HTTPException(status_code=400, detail="entityType, entityId and action are required")

    stmt = select(WorkflowItem).where(WorkflowItem.entityType == entityType, WorkflowItem.entityId == entityId)
    existing = session.exec(stmt).first()
    if existing is None:
        existing = WorkflowItem(id=str(uuid.uuid4()), entityType=entityType, entityId=entityId, entityName=entityId, approvalStatus="awaiting", remarks=payload.get("remarks"), attachments=json.dumps(payload.get("attachments") or []))
        session.add(existing)
        session.commit()
        session.refresh(existing)

    # reuse action endpoint logic
    return workflow_item_action(existing.id, payload, session)
