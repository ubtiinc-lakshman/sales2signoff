# app/db/init_db.py (Ultra Clean Version)
from sqlmodel import SQLModel
from app.db.session import engine

# Just import the package - all models are automatically loaded!
import app.models  # This triggers all imports in __init__.py

def init_db():
    SQLModel.metadata.create_all(engine, checkfirst=True)
    print("Database ready. All tables are created!")