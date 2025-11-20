# app/routers/users.py  (← your existing file)

from fastapi import APIRouter, Depends, HTTPException
from typing import List
from sqlmodel import Session, select
from app.db.session import get_session
from app.models.user import User
from app.models.role import Role  # ← Make sure this is imported

router = APIRouter(prefix="/users", tags=["users"])

# Existing endpoint — keep it
@router.get("/", response_model=List[User])
def list_users(session: Session = Depends(get_session)):
    stmt = select(User)
    return session.exec(stmt).all()


# NEW: Add this endpoint — only returns users with roleId = 4 (Manager)
@router.get("/managers", response_model=List[User])
def get_managers(session: Session = Depends(get_session)):
    managers = session.exec(
        select(User)
        .join(Role)                    # Join with Role table
        .where(Role.id == "4")         # Role ID 4 = Manager
        # Alternative (if you prefer by name): .where(Role.name == "Manager")
    ).all()

    if not managers:
        return []  # Return empty list if no managers

    return managers