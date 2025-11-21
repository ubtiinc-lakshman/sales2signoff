import React, { useEffect, useState } from "react";
import {
  ChevronDown,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  Edit3,
  Trash2,
  ChevronUp,
  Lock,
  XCircle,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import MilestoneTable, { Milestone } from "./MilestoneTable";

interface Props {
  stage: {
    id: string;
    name: string;
    owner?: string;
    approvalDate?: string;
    approvedBy?: string;
    remarks?: string;
    startDate?: string;
    endDate?: string;
    status?: string;
    completion?: number;
    progress?: number;
  };
  milestones: Milestone[];
  onAddMilestone: (stageId: string) => void;
  onEdit: (milestone: Milestone) => void;
  onDelete: (milestone: Milestone) => void;
  onEditStage?: (stageId: string) => void;
  onDeleteStage?: (stageId: string) => void;
  onAddStage?: (projectId?: string) => void;
  projectId?: string;
  loading?: boolean;
  onRefresh?: (projectId?: string) => void;
}

const StageAccordion: React.FC<Props> = ({
  stage,
  milestones,
  onAddMilestone,
  onEdit,
  onDelete,
  onEditStage,
  onDeleteStage,
  onAddStage,
  projectId,
  loading = false,
  onRefresh,
}) => {
  const [open, setOpen] = useState(false);

  const progress = typeof stage.progress === "number" ? stage.progress : stage.completion ?? 0;
  const getNormalizedStatus = (raw: string | undefined | null): string => {
    if (!raw) return "Not Started";
    const s = raw.trim();
    if (s === "In Progress" || s === "in_progress" || s.toLowerCase().includes("progress")) return "In Progress";
    if (s === "Completed" || s === "completed") return "Completed";
    if (s === "Closed" || s === "closed") return "Closed";
    if (s === "Not Started" || s === "not_started") return "Not Started";
    return "Not Started"; // fallback
  };

  const normalizedStatus = getNormalizedStatus(stage.status);

  // Determine if stage is fully interactive
  const isInProgress = normalizedStatus === "In Progress";
  const isDisabled = ["Disabled", "Completed", "Closed"].includes(normalizedStatus);
  const [userRole, setUserRole] = useState("");

  useEffect(() => {
    const userData = JSON.parse(localStorage.getItem("userData") || "{}");
    const roleName = (userData.RoleName || userData.role || "").toLowerCase();
    
    // 🔍 DEBUG LOGS
    console.log("=== StageAccordion Role Check ===");
    console.log("Raw userData:", userData);
    console.log("RoleName field:", userData.RoleName);
    console.log("role field:", userData.role);
    console.log("Final roleName (lowercase):", roleName);
    console.log("Is Manager?", roleName === "manager");
    console.log("Is Admin?", roleName === "admin");
    console.log("================================");
    
    setUserRole(roleName);
  }, []);

  // Force close if not In Progress
  useEffect(() => {
    if (!isInProgress && open) {
      setOpen(false);
    }
  }, [isInProgress, open]);

  // HOUR-BASED COMPLETION — Replace your current calculation with this
  const totalEstimated = (milestones || []).reduce((sum, m) => {
    const hrs = Number(m?.estimatedHours);
    return sum + (isNaN(hrs) ? 0 : hrs);
  }, 0);

  const completedEstimated = (milestones || []).reduce((sum, m) => {
    const status = (m?.status || "").toString().toLowerCase().trim();
    const isCompleted = ["completed", "done", "closed", "finished", "complete"].some(term => 
      status.includes(term)
    );
    const hrs = Number(m?.estimatedHours);
    return isCompleted && !isNaN(hrs) ? sum + hrs : sum;
  }, 0);

  const progressByHours = totalEstimated > 0 
    ? Math.round((completedEstimated / totalEstimated) * 100) 
    : 0;

  const getStageStyle = () => {
    const s = normalizedStatus.toLowerCase();

    if (s === "closed") {
      return {
        border: "border-red-400",
        bg: "bg-red-50",
        icon: <XCircle className="w-6 h-6 text-red-600" />,
        statusBadge: "bg-red-100 text-red-700",
        statusLabel: "Closed",
        opacity: "opacity-75",
      };
    }
    if (s === "completed") {
      return {
        border: "border-green-400",
        bg: "bg-green-50",
        icon: <CheckCircle2 className="w-6 h-6 text-green-600" />,
        statusBadge: "bg-green-100 text-green-700",
        statusLabel: "Completed",
        opacity: "opacity-90",
      };
    }
    if (s === "in progress") {
      return {
        border: "border-yellow-400",
        bg: "bg-yellow-50",
        icon: <Clock className="w-6 h-6 text-yellow-600" />,
        statusBadge: "bg-yellow-100 text-yellow-700",
        statusLabel: "In Progress",
        opacity: "opacity-100",
      };
    }
    return {
      border: "border-slate-300",
      bg: "bg-slate-100/70",
      icon: <Lock className="w-6 h-6 text-slate-500" />,
      statusBadge: "bg-slate-100 text-slate-600",
      statusLabel: normalizedStatus,
      opacity: "opacity-60",
    };
  };

  const style = getStageStyle();

  const handleAddMilestone = () => {
    if (isInProgress) {
      onAddMilestone(stage.id);
      if (onRefresh) onRefresh(projectId);
    }
  };

  return (
    <div
      className={`rounded-xl border-2 ${style.border} ${style.bg} ${style.opacity} overflow-hidden transition-all duration-300 ${
        isDisabled ? "cursor-not-allowed" : "hover:shadow-md"
      }`}
    >
      {/* HEADER */}
      <div className="w-full p-6 flex items-start justify-between">
        <div className="flex items-start gap-4 flex-1">
          <div className="flex-shrink-0 mt-1">{style.icon}</div>

          <div className="flex-1 text-left">
            <div className="flex items-center gap-2 mb-2">
              <span className={`px-3 py-1 rounded-full text-xs font-semibold ${style.statusBadge}`}>
                {style.statusLabel}
              </span>
              {isDisabled && <Lock className="w-4 h-4 text-slate-500" />}
            </div>

            <h3 className={`text-xl font-bold ${isDisabled ? "text-slate-500" : "text-slate-900"}`}>
              {stage.name}
            </h3>

<div className="mt-4 space-y-3">
  {/* Owner */}
  <p className="text-sm text-slate-600">
    Owner: <span className="font-medium">{stage.owner || "Unassigned"}</span>
  </p>

  {/* Remarks - Always visible, shows "-" if empty */}
  <div className="p-4 bg-white border border-slate-300 rounded-xl shadow-sm">
    <p className="text-sm font-medium text-slate-900">
      Remarks:{" "}
      <span className="font-normal text-slate-700">
        {stage.remarks?.trim() ? stage.remarks.trim() : "-"}
      </span>
    </p>
  </div>
</div>

            {/* Hours & Dates Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mt-4">
              <div className="flex items-center gap-2 p-2.5 bg-white rounded-lg border border-slate-200">
                <Calendar className="w-4 h-4 text-slate-500" />
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">START</p>
                  <p className="text-sm font-semibold text-slate-900">{stage.startDate || "—"}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 p-2.5 bg-white rounded-lg border border-slate-200">
                <Calendar className="w-4 h-4 text-slate-500" />
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">END</p>
                  <p className="text-sm font-semibold text-slate-900">{stage.endDate || "—"}</p>
                </div>
              </div>

              <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                <p className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">STATUS</p>
                <p className="text-sm font-semibold text-slate-900">{style.statusLabel}</p>
              </div>

              <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                <p className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">COMPLETION</p>
                <p className="text-sm font-semibold text-slate-900">{Math.round(progress)}% ({completedEstimated} hrs)</p>
              </div>

              <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                <p className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">TOTAL HRS</p>
                <p className="text-sm font-semibold text-slate-900">{totalEstimated} hrs</p>
              </div>
            </div>
          </div>
        </div>

       {/* ACTION BUTTONS — ONLY FOR IN PROGRESS AND (MANAGER OR ADMIN) */}
        {/* ACTION BUTTONS */}
      <div className="flex items-center gap-2 ml-4 flex-shrink-0">
        {isInProgress && (
          <>
            {/* Edit/Delete — Only for Manager/Admin */}
            {(userRole === "manager" || userRole === "admin") && (
              <>
                {onEditStage && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditStage(stage.id);
                    }}
                    className="p-2.5 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-600 transition-all"
                    title="Edit Stage"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                )}

                {onDeleteStage && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteStage(stage.id);
                    }}
                    className="p-2.5 rounded-lg bg-red-100 hover:bg-red-200 text-red-600 transition-all"
                    title="Delete Stage"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </>
            )}

            {/* Expand/Collapse — Visible to EVERYONE */}
            <button
              onClick={() => setOpen(!open)}
              className="p-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-all"
              title={open ? "Collapse" : "Expand"}
            >
              {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </>
        )}
      </div>
      </div>

     {/* REMOVE THIS ENTIRE BLOCK */}
    {onAddStage && isInProgress && (userRole === "manager" || userRole === "admin") && (
      <div className="px-6 pb-4">
        <div className="flex justify-end">
          <button
            onClick={() => onAddStage(projectId)}
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold shadow hover:bg-indigo-700"
          >
            + Add Stage
          </button>
        </div>
      </div>
    )}

      {/* EXPANDED CONTENT — ONLY FOR IN PROGRESS */}
      <AnimatePresence>
        {open && isInProgress && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden border-t-2 border-slate-200"
          >
            <div className="p-6 bg-white/50">
              <div className="flex justify-between items-center mb-4">
                <h4 className="text-base font-bold text-slate-900">Milestones & Tasks</h4>

                {(userRole === "manager" || userRole === "admin") && (
                  <button
                    onClick={handleAddMilestone}
                    className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold shadow hover:bg-blue-700"
                  >
                    + Add Milestone
                  </button>
                )}
              </div>

              {loading ? (
                <div className="text-sm text-slate-500">Loading…</div>
              ) : (
                <MilestoneTable milestones={milestones} onEdit={onEdit} onDelete={onDelete} />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default StageAccordion;