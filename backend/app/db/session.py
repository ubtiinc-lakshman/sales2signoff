from sqlmodel import create_engine, Session
from app.config import settings

def connection_string():
    return (
        f"mssql+pyodbc://{settings.DB_USER}:{settings.DB_PASSWORD}"
        f"@{settings.DB_SERVER}:{settings.DB_PORT}/{settings.DB_NAME}"
        f"?driver=ODBC+Driver+18+for+SQL+Server&encrypt=yes&TrustServerCertificate=no"
    )

DATABASE_URL = connection_string()

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    pool_recycle=1800,
    echo=False
)

def get_session():
    with Session(engine) as session:
        yield session
