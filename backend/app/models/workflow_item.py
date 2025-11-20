from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import date
from app.models.base import BaseUUID

class WorkflowItem(BaseUUID, table=True):
    entityType: str
    entityId: str  # DocumentId or others

    entityName: str
    approvalStatus: str

    approvedBy: Optional[str] = None
    approvalDate: Optional[date] = None

    remarks: Optional[str] = None
    attachments: Optional[str] = None
