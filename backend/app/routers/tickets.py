# app/routers/tickets.py
from typing import List
from fastapi import APIRouter, Form, File, UploadFile, Depends, HTTPException
from sqlmodel import Session, select
from app.core.auth import get_current_user_from_email
import json
import os
from app.db.session import get_session
from app.models.ticket import SupportTicket, SupportTicketRead
from app.models.user import User
from app.models.ticket_message import TicketMessage, TicketMessageRead
from app.core.security import get_current_user
 
router = APIRouter(prefix="/tickets", tags=["Support Tickets"])
 
UPLOAD_DIR = "static/uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)
 
@router.post("/", response_model=SupportTicketRead)
async def create_ticket(
    issue_name: str = Form(...),
    issue_description: str = Form(...),
    category: str = Form(...),
    severity: str = Form(...),
    customer_name: str = Form(...),
    customer_email: str = Form(""),
    user_id: str = Form(""),
    attachments: List[UploadFile] = File(default_factory=list),
    current_user: User = Depends(get_current_user_from_email),
    session: Session = Depends(get_session),
):
    saved_files = []
    for file in attachments:
        if file.filename:
            safe_filename = "".join(c for c in file.filename if c.isalnum() or c in "._- ")
            path = os.path.join(UPLOAD_DIR, safe_filename)
            with open(path, "wb") as f:
                content = await file.read()
                f.write(content)
            saved_files.append(f"/static/uploads/{safe_filename}")
 
    # Find or use current user
    customer = current_user  # Use logged-in user
 
    # Ensure Abdul Malik exists
    abdul_malik = session.exec(
        select(User).where(User.email == "mohammedabdulmalik.m@ubtiinc.com")
    ).first()
    if not abdul_malik:
        abdul_malik = User(
            name="Mohammed Abdul Malik",
            email="mohammedabdulmalik.m@ubtiinc.com",
        )
        session.add(abdul_malik)
        session.commit()
        session.refresh(abdul_malik)
 
    ticket = SupportTicket(
        issue_name=issue_name,
        issue_description=issue_description,
        category=category,
        severity=severity,
        customer_name=customer_name or customer.name,
        customer_email=customer_email or customer.email,
        user_id=customer.id,
        assigned_to_user_id=abdul_malik.id,
        assigned_to=abdul_malik.name,
        attachments=json.dumps(saved_files) if saved_files else None,
        status="Open",
    )
    session.add(ticket)
    session.commit()
    session.refresh(ticket)
    return ticket
 
@router.get("/", response_model=List[SupportTicketRead])
def list_tickets(
    current_user: User = Depends(get_current_user_from_email),
    session: Session = Depends(get_session),
):
    # Check if user is Admin
    is_admin = current_user.role and current_user.role.name.lower() == "admin"
 
    if is_admin:
        tickets = session.exec(
            select(SupportTicket).order_by(SupportTicket.created_at.desc())
        ).all()
        print(f"Admin {current_user.email} → seeing ALL tickets")
    else:
        tickets = session.exec(
            select(SupportTicket)
            .where(SupportTicket.user_id == current_user.id)
            .order_by(SupportTicket.created_at.desc())
        ).all()
        print(f"User {current_user.email} → seeing only their {len(tickets)} tickets")
 
    # ... rest of your enrich code
    enriched_tickets = []
    for ticket in tickets:
        ticket_dict = ticket.model_dump()
        if ticket.assigned_to_user_id:
            assigned = session.exec(select(User).where(User.id == ticket.assigned_to_user_id)).first()
            ticket_dict["assigned_to"] = assigned.name if assigned else "Unassigned"
        else:
            ticket_dict["assigned_to"] = "Unassigned"
        enriched_tickets.append(SupportTicketRead(**ticket_dict))
 
    return enriched_tickets
 
@router.get("/{ticket_id}")
def get_ticket(
    ticket_id: int,
    current_user: User = Depends(get_current_user_from_email),
    session: Session = Depends(get_session),
):
    ticket = session.exec(select(SupportTicket).where(SupportTicket.id == ticket_id)).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
 
    # Authorization: Admin or owner only
    is_admin = current_user.role and current_user.role.name.lower() in ["admin", "administrator"]
    if not (is_admin or ticket.user_id == current_user.id):
        raise HTTPException(status_code=403, detail="Not authorized to view this ticket")
 
    ticket_dict = ticket.model_dump()
 
    # Assigned name
    if ticket.assigned_to_user_id:
        assigned = session.exec(select(User).where(User.id == ticket.assigned_to_user_id)).first()
        ticket_dict["assigned_to"] = assigned.name if assigned else "Unassigned"
 
    # Include messages
    messages = session.exec(
        select(TicketMessage)
        .where(TicketMessage.ticket_id == ticket_id)
        .order_by(TicketMessage.created_at)
    ).all()
    ticket_dict["messages"] = [msg.model_dump() for msg in messages]
 
    return ticket_dict
 
 
@router.patch("/{ticket_id}/status")
def update_ticket_status(
    ticket_id: int,
    status_update: dict,
    current_user: User = Depends(get_current_user_from_email),
    session: Session = Depends(get_session),
):
    ticket = session.exec(select(SupportTicket).where(SupportTicket.id == ticket_id)).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
 
    # Only admin or owner can update status
    is_admin = current_user.role and current_user.role.name.lower() in ["admin", "administrator"]
    if not (is_admin or ticket.user_id == current_user.id):
        raise HTTPException(status_code=403, detail="Not authorized")
 
    new_status = status_update.get("status", ticket.status)
    ticket.status = new_status
 
    if new_status == "Closed":
        from datetime import datetime
        ticket.closed_at = datetime.utcnow()
 
    session.add(ticket)
    session.commit()
    session.refresh(ticket)
    return ticket