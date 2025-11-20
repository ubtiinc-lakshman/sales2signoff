from sqlmodel import Session, select
from app.models.project import Project

def get_projects(db: Session):
    return db.exec(select(Project)).all()

def get_project_by_id(db: Session, project_id: int):
    return db.get(Project, project_id)

def create_project(db: Session, project_data):
    project = Project(**project_data.dict())
    db.add(project)
    db.commit()
    db.refresh(project)
    return project

def update_project(db: Session, project_id: int, project_data):
    project = db.get(Project, project_id)
    if not project:
        return None
    for key, value in project_data.dict(exclude_unset=True).items():
        setattr(project, key, value)
    db.add(project)
    db.commit()
    db.refresh(project)
    return project

def delete_project(db: Session, project_id: int):
    project = db.get(Project, project_id)
    if not project:
        return None
    db.delete(project)
    db.commit()
    return project
