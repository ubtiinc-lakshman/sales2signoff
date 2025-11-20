# app/models/__init__.py
from .audit_log import AuditLog
from .client import Client
from .document import Document
from .document_link import DocumentLink
from .meeting import Meeting
from .project import Project
from .proposal import Proposal
from .role import Role
from .stage import Stage
from .task import Task
from .task_assignment import TaskAssignment
from .ticket import SupportTicket
from .user import User
from .workflow_item import WorkflowItem
from .workflow_update import WorkflowUpdate

# ADD THIS LINE — THIS IS THE MISSING ONE!
from .dim_date import DimDate

# Update __all__ to include DimDate
__all__ = [
    "AuditLog", "Client", "Document", "DocumentLink", "Meeting", "Project",
    "Proposal", "Role", "Stage", "Task", "TaskAssignment", "SupportTicket",
    "User", "WorkflowItem", "WorkflowUpdate",
    "DimDate"   # ← ADD THIS TOO!
]