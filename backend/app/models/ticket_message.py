# app/models/ticket_message.py
from typing import Optional
from sqlmodel import SQLModel, Field
from datetime import datetime

class TicketMessage(SQLModel, table=True):
    __tablename__ = "ticket_message"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    ticket_id: int = Field(foreign_key="supportticket.id", index=True)
    author_name: str = Field(max_length=255)
    role: str = Field(max_length=50)  # "Customer" or "Support"
    message: str
    is_private: bool = Field(default=False)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    attachments: Optional[str] = Field(default=None)


class TicketMessageRead(SQLModel):
    id: int
    ticket_id: int
    author_name: str
    role: str
    message: str
    is_private: bool
    created_at: datetime
    attachments: Optional[str]