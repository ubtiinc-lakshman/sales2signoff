from sqlmodel import SQLModel, Field, Relationship
from typing import Optional

class TaskAssignment(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)

    task_id: str = Field(foreign_key="task.id", max_length=36)
    user_id: str = Field(foreign_key="user.id", max_length=36)

    task: Optional["Task"] = Relationship(back_populates="assignments")
    user: Optional["User"] = Relationship()
