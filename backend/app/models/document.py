from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime
import uuid

def gen_uuid():
    return str(uuid.uuid4())

class Document(SQLModel, table=True):
    id: str = Field(default_factory=gen_uuid, primary_key=True, max_length=36)

    projectId: Optional[str] = Field(
        default=None,
        foreign_key="project.id",
        max_length=36        # <-- FIXED
    )

    name: str
    storedFilename: Optional[str] = None
    type: Optional[str] = None
    size: Optional[int] = None
    uploadedAt: Optional[datetime] = None
    uploadedBy: Optional[str] = None
    tags: Optional[str] = None
