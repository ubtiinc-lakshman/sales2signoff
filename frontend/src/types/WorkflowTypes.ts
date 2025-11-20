export type ApprovalState = "approved" | "awaiting" | "rejected" | "rework";

export interface MilestoneAttachment {
  id: string;
  name: string;
  url: string;
}

export interface Milestone {
  id: string;
  stageId: string;
  projectId: string;
  name: string;
  estimatedHours: number;
  approvalStatus: ApprovalState;
  description?: string;
  attachments: MilestoneAttachment[];
}

export interface Stage {
  id: string;
  projectId: string;
  name: string;
  owner: string;
  startDate: string;
  endDate: string;
  remarks?: string;
  completion: number;
}

export interface Project {
  id: string;
  name: string;
  manager: string;
  clientName: string;
  clientEmail: string;
  progress: number;
  description?: string;
}