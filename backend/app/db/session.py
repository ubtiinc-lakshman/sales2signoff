from sqlmodel import create_engine, Session
import urllib.parse
from sqlalchemy import create_engine
from sqlalchemy.engine import URL
from app.config import settings

# Your ODBC connection string
odbc_connection_string = (
    "DRIVER={ODBC Driver 18 for SQL Server};"  
    f"SERVER={settings.DB_SERVER},{settings.DB_PORT};"
    f"DATABASE={settings.DB_NAME};"
    f"UID={settings.DB_USER};"
    f"PWD={settings.DB_PASSWORD};"
    "Encrypt=yes;"
    "TrustServerCertificate=no;"
    "Connection Timeout=60;"
)

# URL-encode the ODBC connection string
quoted_odbc_string = urllib.parse.quote_plus(odbc_connection_string)
# Create a SQLAlchemy URL object
connection_url = URL.create(
    "mssql+pyodbc",
    query={"odbc_connect": quoted_odbc_string}
)
 

# def connection_string():
#     return (
#         f"mssql+pyodbc://{settings.DB_USER}:{settings.DB_PASSWORD}"
#         f"@{settings.DB_SERVER}:{settings.DB_PORT}/{settings.DB_NAME}"
#         f"?driver=ODBC+Driver+18+for+SQL+Server&encrypt=yes&TrustServerCertificate=no"
#     )

engine = create_engine(
    connection_url,
    pool_pre_ping=True,
    pool_recycle=1800,
    echo=False
)



def get_session():
    with Session(engine) as session:
        yield session
