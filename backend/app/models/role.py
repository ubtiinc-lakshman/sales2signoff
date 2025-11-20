from sqlmodel import SQLModel, Field, Relationship
import uuid

def gen_uuid():
    return str(uuid.uuid4())

class Role(SQLModel, table=True):
    id: str = Field(default_factory=gen_uuid, primary_key=True, max_length=36)
    name: str

    users: list["User"] = Relationship(back_populates="role")
