from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime

class Client(SQLModel, table=True):
    ClientID: Optional[int] = Field(default=None, primary_key=True)
    ClientName: str
    ContactPerson: str
    Email: str
    Phone: Optional[str] = None
    Industry: Optional[str] = None
    Address: Optional[str] = None
    CreatedDate: Optional[datetime] = None
