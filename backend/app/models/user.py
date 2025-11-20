# app/models/user.py
from sqlmodel import SQLModel, Field, Relationship
from typing import Optional, List
import uuid


def gen_uuid():
    return str(uuid.uuid4())


class User(SQLModel, table=True):
    id: str = Field(default_factory=gen_uuid, primary_key=True, max_length=36)

    name: str = Field(max_length=255)
    
    email: str = Field(
        max_length=255,
        unique=True,
        index=True,
        nullable=False,
        sa_column_kwargs={"unique": True}
    )

    roleId: Optional[str] = Field(default=None, foreign_key="role.id", max_length=36)

    avatar: Optional[str] = None
    phone: Optional[str] = None
    company: Optional[str] = None
    bio: Optional[str] = None

    role: Optional["Role"] = Relationship(back_populates="users")
    task_assignments: List["TaskAssignment"] = Relationship(back_populates="user")

    # FINAL FIX — THIS IS THE ONE THAT MAKES EVERYTHING WORK
    support_tickets: List["SupportTicket"] = Relationship(
        back_populates="user",
        sa_relationship_kwargs=dict(foreign_keys="SupportTicket.user_id")
    )
    assigned_tickets: List["SupportTicket"] = Relationship(
        back_populates="assigned_user",
        sa_relationship_kwargs=dict(foreign_keys="SupportTicket.assigned_to_user_id")
    )