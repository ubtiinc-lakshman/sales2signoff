# app/models/ticket.py
from typing import Optional
from sqlmodel import SQLModel, Field, Relationship
from datetime import datetime


class SupportTicketBase(SQLModel):
    issue_name: str = Field(index=True, max_length=255)
    issue_description: str

    category: str = Field(max_length=100)
    severity: str = Field(index=True, max_length=50)

    customer_name: str = Field(index=True, max_length=255)
    customer_email: Optional[str] = Field(default=None, max_length=255, index=True)

    user_id: Optional[str] = Field(default=None, foreign_key="user.id", max_length=36, index=True)
    assigned_to_user_id: Optional[str] = Field(default=None, foreign_key="user.id", max_length=36, index=True)

    assigned_to: str = Field(default="Mohammed Abdul Malik", max_length=255)
    status: str = Field(default="Open", index=True, max_length=50)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    closed_at: Optional[datetime] = None
    attachments: Optional[str] = Field(default=None)


class SupportTicket(SupportTicketBase, table=True):
    __tablename__ = "supportticket"

    id: Optional[int] = Field(default=None, primary_key=True)

    # THIS IS THE ONLY WORKING WAY IN SQLMODEL 0.0.14+ (2024–2025)
    user: Optional["User"] = Relationship(
        back_populates="support_tickets",
        sa_relationship_kwargs=dict(foreign_keys="SupportTicket.user_id")
    )
    assigned_user: Optional["User"] = Relationship(
        back_populates="assigned_tickets",
        sa_relationship_kwargs=dict(foreign_keys="SupportTicket.assigned_to_user_id")
    )


class SupportTicketRead(SupportTicketBase):
    id: int
    user_id: Optional[str]
    assigned_to_user_id: Optional[str]
    created_at: datetime