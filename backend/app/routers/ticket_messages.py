# app/routers/ticket_messages.py
from typing import List
from fastapi import APIRouter, Form, File, UploadFile, Depends, HTTPException, Header
from sqlmodel import Session, select
import json
import os

from app.db.session import get_session
from app.models.ticket_message import TicketMessage, TicketMessageRead
from app.models.user import User
from app.models.role import Role

router = APIRouter(prefix="/ticket-messages", tags=["Ticket Messages"])

UPLOAD_DIR = "static/uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)


@router.post("/{ticket_id}", response_model=TicketMessageRead)
async def create_message(
    ticket_id: int,
    message: str = Form(...),
    is_private: bool = Form(False),
    attachments: List[UploadFile] = File(default_factory=list),
    session: Session = Depends(get_session),
    Authorization: str = Header(None),     # <-- email comes here
):
    """
    Creates a new message for a ticket.
    User email comes from Authorization header.
    Name + Role are pulled from User + Role tables automatically.
    """

    # 1️⃣ Validate email from header
    if not Authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization email")

    email = Authorization.lower().strip()

    # 2️⃣ Load User using email
    user = session.exec(select(User).where(User.email == email)).first()
    if not user:
        raise HTTPException(status_code=403, detail="User not found")

    # 3️⃣ Load Role from roleId
    role_name = "User"  # Default
    if user.roleId:
        role_obj = session.exec(select(Role).where(Role.id == user.roleId)).first()
        if role_obj:
            role_name = role_obj.name

    # 4️⃣ Save attachments
    saved_files = []
    for file in attachments:
        if file.filename:
            safe_filename = "".join(c for c in file.filename if c.isalnum() or c in "._- ")
            path = os.path.join(UPLOAD_DIR, safe_filename)

            with open(path, "wb") as f:
                f.write(await file.read())

            saved_files.append(f"/static/uploads/{safe_filename}")

    # 5️⃣ Build message object
    msg = TicketMessage(
        ticket_id=ticket_id,
        author_name=user.name,       # from User table
        role=role_name,              # from Role table
        message=message,
        is_private=is_private,
        attachments=json.dumps(saved_files) if saved_files else None,
    )

    session.add(msg)
    session.commit()
    session.refresh(msg)
    return msg


@router.get("/{ticket_id}", response_model=List[TicketMessageRead])
def get_messages(
    ticket_id: int,
    session: Session = Depends(get_session),
):
    """
    Returns messages for a ticket sorted by created_at
    """
    messages = session.exec(
        select(TicketMessage)
        .where(TicketMessage.ticket_id == ticket_id)
        .order_by(TicketMessage.created_at)
    ).all()

    return messages
