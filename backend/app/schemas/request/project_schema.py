from pydantic import BaseModel
from typing import Optional

class ProjectCreate(BaseModel):
    ProjectCode: str
    ProjectName: str
    ClientID: int
    ManagerID: int
    PreSalesMode: str
    ProjectMode: str
    ProjectType: str
    ProjectDesc: Optional[str] = None
    Priority: str
    Department: str
    Status: str
    StartDate: Optional[str] = None
    EndDate: Optional[str] = None
    ProgressPercent: Optional[float] = None
    EstimatedHours: Optional[float] = None
    EstimatedCost: Optional[float] = None
    BillingType: str
    Currency: str
    ProposalID: Optional[int] = None
    NDARequired: Optional[bool] = None

class ProjectUpdate(BaseModel):
    ProjectCode: Optional[str] = None
    ProjectName: Optional[str] = None
    ClientID: Optional[int] = None
    ManagerID: Optional[int] = None
    PreSalesMode: Optional[str] = None
    ProjectMode: Optional[str] = None
    ProjectType: Optional[str] = None
    ProjectDesc: Optional[str] = None
    Priority: Optional[str] = None
    Department: Optional[str] = None
    Status: Optional[str] = None
    StartDate: Optional[str] = None
    EndDate: Optional[str] = None
    ProgressPercent: Optional[float] = None
    EstimatedHours: Optional[float] = None
    EstimatedCost: Optional[float] = None
    BillingType: Optional[str] = None
    Currency: Optional[str] = None
    ProposalID: Optional[int] = None
    NDARequired: Optional[bool] = None
