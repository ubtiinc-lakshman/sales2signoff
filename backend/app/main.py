# main.py  ← THIS IS NOW PERFECT!
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os
from app.routers.email_notifications import router as email_router

# All your routers
from app.routers import (
    documents, projects, stages, tasks, users,
    workflow, workflow_items,ticket_messages,
    tickets  # ← NOW INCLUDED!
)

from app.db.init_db import init_db

app = FastAPI(
    title="Sales2Signoff API",
    version="1.0.0",
    description="Internal Support Ticket System + Project Management"
)

# Create upload directory
UPLOAD_DIR = os.path.join(os.getcwd(), "static", "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

# CORS - allow React/Vite
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
# Serve static files (images, PDFs)
app.mount("/static", StaticFiles(directory="static"), name="static")

# === INCLUDE ALL ROUTERS ===
app.include_router(projects.router)
app.include_router(stages.router)
app.include_router(tasks.router)
app.include_router(tickets.router)        # ← NOW INCLUDED!
app.include_router(users.router)
app.include_router(workflow_items.router)
app.include_router(ticket_messages.router)
app.include_router(documents.router)
app.include_router(workflow.router)
app.include_router(email_router)

@app.on_event("startup")
def on_startup():
    init_db()

@app.get("/")
def root():
    return {
        "message": "Sales2Signoff API is running!",
        "tickets_endpoint": "/tickets",
        "docs": "/docs"
    }


