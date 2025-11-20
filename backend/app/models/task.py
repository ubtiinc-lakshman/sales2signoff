# app/models/task.py
from sqlmodel import SQLModel, Field, Relationship
from typing import Optional, List
from datetime import date, datetime
import uuid


def gen_uuid():
    return str(uuid.uuid4())


class Task(SQLModel, table=True):
    id: str = Field(default_factory=gen_uuid, primary_key=True, max_length=36)

    stageId: Optional[str] = Field(default=None, foreign_key="stage.id", max_length=36)
    projectId: Optional[str] = Field(default=None, foreign_key="project.id", max_length=36)

    name: Optional[str] = None
    priority: Optional[str] = None
    startDate: Optional[date] = None
    dueDate: Optional[date] = None
    status: Optional[str] = Field(default="not_started", max_length=50)
    estimatedHours: Optional[float] = None
    actualHours: Optional[float] = None
    comments: Optional[str] = None

    createdAt: datetime = Field(default_factory=datetime.utcnow)
    updatedAt: datetime = Field(default_factory=datetime.utcnow)

    pdfFilename: Optional[str] = None
    pdfContentType: Optional[str] = None

    # Relationships — ALL FIXED
    stage: Optional["Stage"] = Relationship(back_populates="tasks")
    project: Optional["Project"] = Relationship(back_populates="tasks")
    assignments: List["TaskAssignment"] = Relationship(back_populates="task")