# backend/app/core/auth.py
from fastapi import Depends, Header, HTTPException
from sqlmodel import Session, select
from app.db.session import get_session
from app.models.user import User
 
async def get_current_user_from_email(
    authorization: str = Header(None),
    session: Session = Depends(get_session)
) -> User:
    """
    Simple auth: Frontend sends email in Authorization header
    We find user by email → return User object
    """
    if not authorization or "@" not in authorization:
        raise HTTPException(status_code=401, detail="Missing or invalid email")
 
    email = authorization.strip().lower()
 
    user = session.exec(
        select(User).where(User.email == email)
    ).first()
 
    if not user:
        raise HTTPException(status_code=404, detail=f"User not found: {email}")
 
    # Optional: Load role to prevent lazy loading issues
    if user.role:
        session.refresh(user, ["role"])
 
    return user