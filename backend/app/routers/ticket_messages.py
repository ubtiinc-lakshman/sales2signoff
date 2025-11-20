from fastapi import APIRouter, Depends, HTTPException
from fastapi import Form, File, UploadFile
from sqlmodel import Session
from datetime import datetime
import json, os

from app.db.session import get_session
from app.models.ticket_message import (
    TicketMessage,
    TicketMessageCreate,
    TicketMessageRead,
)
from app.models.ticket import SupportTicket

router = APIRouter(prefix="/ticket-messages", tags=["ticket-messages"])

UPLOAD_DIR = "static/uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)


# -------------------------------------------
# CREATE MESSAGE UNDER TICKET
# -------------------------------------------
@router.post("/{ticket_id}", response_model=TicketMessageRead)
async def add_message(
    ticket_id: int,
    author_name: str = Form(...),
    role: str = Form(...),             # "Customer" or "Support"
    message: str = Form(...),
    is_private: bool = Form(False),
    attachments: list[UploadFile] = File(default_factory=list),
    session: Session = Depends(get_session),
):

    ticket = session.get(SupportTicket, ticket_id)
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    saved_files = []
    for file in attachments:
        path = f"{UPLOAD_DIR}/{file.filename}"
        with open(path, "wb") as f:
            f.write(await file.read())
        saved_files.append(f"/static/uploads/{file.filename}")

    new_msg = TicketMessage(
        ticket_id=ticket_id,
        author_name=author_name,
        role=role,
        message=message,
        is_private=is_private,
        attachments=json.dumps(saved_files) if saved_files else None,
    )

    session.add(new_msg)
    session.commit()
    session.refresh(new_msg)

    return new_msg


# -------------------------------------------
# GET ALL MESSAGES OF A TICKET
# -------------------------------------------
@router.get("/{ticket_id}", response_model=list[TicketMessageRead])
def get_messages(ticket_id: int, session: Session = Depends(get_session)):
    msgs = session.exec(
        select(TicketMessage).where(TicketMessage.ticket_id == ticket_id).order_by(TicketMessage.created_at.asc())
    ).all()
    return msgs
