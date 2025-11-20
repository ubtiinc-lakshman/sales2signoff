from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import date, datetime
import uuid

def gen_uuid():
    return str(uuid.uuid4())

class Meeting(SQLModel, table=True):
    id: str = Field(default_factory=gen_uuid, primary_key=True, max_length=36)

    projectId: str = Field(
        foreign_key="project.id",
        max_length=36               # <-- FIXED
    )

    title: str
    date: date
    startTime: str
    endTime: str

    participants: Optional[str] = None
    agenda: Optional[str] = None
    notes: Optional[str] = None
    decisions: Optional[str] = None
    actionItems: Optional[str] = None
    attachments: Optional[str] = None
    summary: Optional[str] = None

    createdAt: Optional[datetime] = None
    createdBy: Optional[str] = None
