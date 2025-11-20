from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime


class DocumentLink(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)

    # MUST MATCH document.id (VARCHAR(36))
    documentId: str = Field(
        foreign_key="document.id",
        max_length=36,
        nullable=False
    )

    resourceType: str
    resourceId: str
    createdAt: datetime = Field(default_factory=datetime.utcnow)
    uploadedBy: Optional[str] = None
    metadata_json: Optional[str] = None
