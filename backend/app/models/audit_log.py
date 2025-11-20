from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime
import uuid

def gen_uuid():
    return str(uuid.uuid4())

class AuditLog(SQLModel, table=True):
    id: str = Field(default_factory=gen_uuid, primary_key=True, max_length=36)

    action: str
    user: str
    userId: str

    projectId: Optional[str] = Field(
        default=None,
        foreign_key="project.id",
        max_length=36   # <-- FIXED
    )

    resourceType: str
    timestamp: datetime
    details: Optional[str] = None
