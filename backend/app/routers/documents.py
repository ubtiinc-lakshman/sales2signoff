from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException
from sqlmodel import Session, select
from typing import Optional, List
from app.db.session import get_session
from app.models.document import Document
from app.models.document_link import DocumentLink
import uuid
import os
import shutil
from datetime import datetime

router = APIRouter(prefix="/documents", tags=["documents"])

UPLOAD_DIR = os.path.join(os.getcwd(), "static", "uploads")
PUBLIC_URL_PREFIX = "/static/uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

def _make_file_url(stored_filename: str) -> str:
    return f"{PUBLIC_URL_PREFIX}/{stored_filename}"

@router.post("/", response_model=dict, status_code=201)
async def upload_document(
    file: UploadFile = File(...),
    projectId: str = Form(...),
    resourceType: Optional[str] = Form(None),
    resourceId: Optional[str] = Form(None),
    uploadedBy: Optional[str] = Form(None),
    session: Session = Depends(get_session),
):
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")
    safe_filename = file.filename.replace("/", "-").replace("\\", "-")
    doc_id = str(uuid.uuid4())
    stored_filename = f"{doc_id}-{safe_filename}"
    path = os.path.join(UPLOAD_DIR, stored_filename)

    try:
        with open(path, "wb") as out_f:
            shutil.copyfileobj(file.file, out_f)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save file: {e}")

    doc = Document(
        id=doc_id,
        projectId=projectId,
        name=file.filename,
        storedFilename=stored_filename,
        type=file.content_type or "application/octet-stream",
        size=os.path.getsize(path),
        uploadedAt=datetime.utcnow(),
        uploadedBy=uploadedBy,
    )
    session.add(doc)
    session.commit()
    session.refresh(doc)

    if resourceType and resourceId:
        link = DocumentLink(documentId=doc.id, resourceType=resourceType, resourceId=resourceId, uploadedBy=uploadedBy)
        session.add(link)
        session.commit()
        session.refresh(link)

    return {
        "id": doc.id,
        "name": doc.name,
        "type": doc.type,
        "size": doc.size,
        "uploadedAt": doc.uploadedAt,
        "uploadedBy": doc.uploadedBy,
        "url": _make_file_url(doc.storedFilename),
    }

@router.post("/link", response_model=dict)
def link_document(
    documentId: str,
    resourceType: str,
    resourceId: str,
    uploadedBy: Optional[str] = Form(None),
    session: Session = Depends(get_session),
):
    doc = session.get(Document, documentId)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    link = DocumentLink(documentId=documentId, resourceType=resourceType, resourceId=resourceId, uploadedBy=uploadedBy)
    session.add(link)
    session.commit()
    session.refresh(link)
    return {"message": "linked", "linkId": link.id}

# @router.get("/resources/{resourceType}/{resourceId}", response_model=List[dict])
# def get_documents_for_resource(resourceType: str, resourceId: str, session: Session = Depends(get_session)):
#     stmt = select(Document, DocumentLink).join(DocumentLink, Document.id == DocumentLink.documentId).where(
#         DocumentLink.resourceType == resourceType, DocumentLink.resourceId == resourceId
#     )
#     rows = session.exec(stmt).all()
#     out = []
#     for doc, link in rows:
#         stored = doc.storedFilename or f"{doc.id}-{doc.name.replace('/', '-').replace('\\\\','-')}"
#         out.append(
#             {
#                 "id": doc.id,
#                 "name": doc.name,
#                 "type": doc.type,
#                 "size": doc.size,
#                 "uploadedAt": doc.uploadedAt,
#                 "uploadedBy": doc.uploadedBy,
#                 "url": _make_file_url(stored),
#             }
#         )
#     return out
