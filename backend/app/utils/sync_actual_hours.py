# app/utils/sync_actual_hours.py
from sqlmodel import Session, select
from sqlalchemy import func
from app.models.project import Project
from app.models.task import Task


def sync_project_actual_hours(session: Session, project_id: str):
    """
    Recalculate and update Project.actualHours based on sum of Task.actualHours
    Called automatically on every task change
    """
    total = session.exec(
        select(func.coalesce(func.sum(Task.actualHours), 0))
        .where(Task.projectId == project_id)
        .where(Task.actualHours.is_not(None))
        .where(Task.actualHours > 0)
    ).one()

    project = session.get(Project, project_id)
    if project:
        project.actualHours = round(float(total), 2)
        session.add(project)
        session.commit()
        session.refresh(project)