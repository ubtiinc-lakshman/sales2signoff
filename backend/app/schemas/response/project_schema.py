from pydantic import BaseModel

class ProjectResponse(BaseModel):
    id: int
    name: str
    poc: str
    estimation: str
    stage: str
    signoffStatus: str

    class Config:
        from_attributes = True
