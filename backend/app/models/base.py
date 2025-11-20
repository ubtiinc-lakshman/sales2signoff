from sqlmodel import SQLModel, Field
import uuid

def gen_uuid():
    return str(uuid.uuid4())

class BaseUUID(SQLModel):
    id: str = Field(default_factory=gen_uuid, primary_key=True, max_length=36)
