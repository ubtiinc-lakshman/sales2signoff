import { ApprovalState } from "../types/WorkflowTypes";

export const approvalLabels: Record<ApprovalState, string> = {
  approved: "Approved",
  awaiting: "Awaiting Approval",
  rejected: "Rejected",
  rework: "Rework Required",
};

export const statusColors: Record<ApprovalState, string> = {
  approved: "text-green-600",
  awaiting: "text-yellow-600",
  rejected: "text-red-600",
  rework: "text-orange-600",
};