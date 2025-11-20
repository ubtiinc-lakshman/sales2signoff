from sqlmodel import SQLModel, Field, Relationship
from typing import Optional, List
from datetime import date, datetime
import uuid

def gen_uuid():
    return str(uuid.uuid4())

class Stage(SQLModel, table=True):
    id: str = Field(default_factory=gen_uuid, primary_key=True, max_length=36)

    projectId: str = Field(foreign_key="project.id", max_length=36)
    blockKey: Optional[str] = Field(default="custom", max_length=100)
    name: str
    status: str = Field(default="Disabled", max_length=50)  # Disabled, In Progress, Completed
    order: int = Field(default=0, index=True)  # Critical for sequencing

    startDate: Optional[date] = None
    endDate: Optional[date] = None
    owner: Optional[str] = None
    notes: Optional[str] = None
    remarks: Optional[str] = None
    progress: Optional[int] = Field(default=0)

    createdAt: datetime = Field(default_factory=datetime.utcnow)
    updatedAt: datetime = Field(default_factory=datetime.utcnow)

    tasks: List["Task"] = Relationship(back_populates="stage")
    project: Optional["Project"] = Relationship(back_populates="stages")