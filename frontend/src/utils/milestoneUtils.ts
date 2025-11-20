import { Milestone } from "../types/WorkflowTypes";

export const groupMilestonesByStage = (milestones: Milestone[]) => {
  const map = new Map<string, Milestone[]>();
  milestones.forEach((m) => {
    if (!map.has(m.stageId)) map.set(m.stageId, []);
    map.get(m.stageId)!.push(m);
  });
  return map;
};