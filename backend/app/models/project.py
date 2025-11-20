# app/models/project.py
import uuid
from datetime import date, datetime
from typing import Optional, List

from sqlmodel import SQLModel, Field, Relationship, Column
from sqlalchemy import ForeignKey
from sqlalchemy.types import Date


def gen_uuid():
    return str(uuid.uuid4())


class Project(SQLModel, table=True):
    id: str = Field(default_factory=gen_uuid, primary_key=True, max_length=36)

    name: str = Field(index=True)
    clientName: str = Field(index=True)

    clientEmail: Optional[str] = None
    teamName: Optional[str] = None
    manager: Optional[str] = None
    description: Optional[str] = None
    stage: Optional[str] = None
    status: Optional[str] = None

    estimation: Optional[int] = None
    budget: Optional[float] = None
    timeline: Optional[str] = None

    # Real FK to DimDate (kept exactly as you want)
    startDate: Optional[date] = Field(
        default=None,
        sa_column=Column(
            Date,
            ForeignKey("DimDate.FullDate", ondelete="SET NULL"),
            nullable=True,
            index=True
        ),
        description="Project start date - references DimDate.FullDate"
    )

    endDate: Optional[date] = None
    actualEndDate: Optional[date] = None

    meetingNotes: Optional[str] = None
    nda: Optional[str] = None
    sponsor: Optional[str] = None
    qpmSummary: Optional[str] = None
    comments: Optional[str] = None
    approvalsStatus: Optional[str] = None
    progress: Optional[int] = Field(default=0)

    estimatedHours: Optional[int] = None
    estimatedCost: Optional[float] = None
    actualHours: Optional[float] = Field(default=0.0)

    billingType: Optional[str] = None
    currency: Optional[str] = None
    proposal: Optional[str] = None
    presalesMode: Optional[str] = None
    projectMode: Optional[str] = None
    projectType: Optional[str] = None
    priority: Optional[str] = None
    department: Optional[str] = None

    createdAt: datetime = Field(default_factory=datetime.utcnow)
    updatedAt: datetime = Field(default_factory=datetime.utcnow)

    # ===================================================================
    # CRITICAL: CASCADE DELETE — THIS FIXES YOUR ERROR FOREVER
    # ===================================================================
    stages: List["Stage"] = Relationship(
        back_populates="project",
        sa_relationship_kwargs={
            "cascade": "all, delete-orphan",
            "passive_deletes": True
        }
    )

    tasks: List["Task"] = Relationship(
        back_populates="project",
        sa_relationship_kwargs={
            "cascade": "all, delete-orphan",
            "passive_deletes": True
        }
    )

    # Keep your DimDate reference
    start_date_dim: Optional["DimDate"] = Relationship(back_populates="projects_start")