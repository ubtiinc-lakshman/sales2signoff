from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import date


class Proposal(SQLModel, table=True):
    ProposalID: Optional[int] = Field(default=None, primary_key=True)

    # MUST MATCH Project.id EXACTLY (VARCHAR(36))
    ProjectID: str = Field(foreign_key="project.id", max_length=36)

    ProposalDate: Optional[date] = None
    ApprovedDate: Optional[date] = None
    EstimatedHours: Optional[float] = None
    EstimatedCost: Optional[float] = None

    BillingType: str
    AssessmentDuration: Optional[str] = None
    POCDuration: Optional[str] = None
    ProjectDuration: Optional[str] = None
    ProposalFile: Optional[str] = None
    ClientApprovalStatus: str
