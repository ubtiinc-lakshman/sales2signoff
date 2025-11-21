from typing import List, Optional
from pathlib import Path
from dotenv import load_dotenv
import os

# def _load_env():
#     here = Path(__file__).resolve().parent
#     for p in [here, *here.parents]:
#         env_file = p / ".env"
#         if env_file.exists():
#             load_dotenv(str(env_file))
#             print(f"Loaded .env from: {env_file}")
#             return
#     print(".env not found.")

# _load_env()
load_dotenv()

try:
    from pydantic_settings import BaseSettings
except:
    from pydantic import BaseSettings


class Settings(BaseSettings):
    DB_SERVER: str
    DB_PORT: int = 1433
    DB_NAME: str
    DB_USER: str
    DB_PASSWORD: str

    BACKEND_CORS_ORIGINS: str = ""

    class Config:
        extra = "allow"

    def cors_list(self) -> List[str]:
        if not self.BACKEND_CORS_ORIGINS:
            return []
        return [x.strip() for x in self.BACKEND_CORS_ORIGINS.split(",")]


settings = Settings()
