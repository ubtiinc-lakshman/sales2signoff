from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import date, datetime
import uuid


def gen_uuid():
    return str(uuid.uuid4())


class WorkflowUpdate(SQLModel, table=True):
    id: str = Field(default_factory=gen_uuid, primary_key=True, max_length=36)

    # FK MUST MATCH Project.id EXACTLY
    projectId: str = Field(
        foreign_key="project.id",
        max_length=36
    )

    title: str
    notes: Optional[str] = None
    status: str
    effort: Optional[str] = None
    deliverables: Optional[str] = None
    date: date
    createdAt: Optional[datetime] = None
    createdBy: Optional[str] = None
