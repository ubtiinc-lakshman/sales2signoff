// components/MilestoneTable.tsx
import React, { useState, useEffect } from "react";
import { Edit2, Trash2, Clock, Check } from "lucide-react";
import axios from "axios";
import ConfirmationModal from "./ConfirmtionModal";

export interface Milestone {
  id: string;
  name?: string;
  title?: string;
  estimatedHours?: number;
  description?: string;
  status: "not-started" | "in-progress" | "completed";
}

interface Props {
  milestones: Milestone[];
  onEdit: (milestone: Milestone) => void;
  /**
   * parent delete handler (optional). If provided, it will be called directly when delete is clicked.
   * This component will NOT show a delete confirmation modal; use your existing delete modal.
   */
  onDelete?: (milestone: Milestone) => Promise<void> | void;
  /**
   * parent complete handler (optional). If provided, it will be called when confirming completion.
   * If not provided, component calls PUT /tasks/{id}/complete (fallback: PUT /tasks/{id} with status).
   */
  onComplete?: (milestone: Milestone) => Promise<void> | void;
  /**
   * parent refresh function (should reload project/stage data). If not provided, component will reload window.
   */
  onRefetch?: () => Promise<void> | void;
  apiBase?: string;
}

const DEFAULT_API = (import.meta as any)?.env?.VITE_API_BASE || "http://127.0.0.1:8000";

const MilestoneTable: React.FC<Props> = ({
  milestones,
  onEdit,
  onDelete,
  onComplete,
  onRefetch,
  apiBase = DEFAULT_API,
}) => {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, setPending] = useState<Milestone | null>(null);
  const [confirmAction, setConfirmAction] = useState<"complete" | null>(null);
  const [userRole, setUserRole] = useState("");

  useEffect(() => {
    const userData = JSON.parse(localStorage.getItem("userData") || "{}");
    const roleName = (userData.RoleName || userData.role || "").toLowerCase();
    setUserRole(roleName);
  }, []);

  const labelFor = (m: Milestone) => m.name?.trim() || m.title?.trim() || "Untitled Milestone";

  const getStatusBadge = (status: Milestone["status"]) => {
    switch (status) {
      case "not-started":
        return "bg-slate-100 text-slate-700";
      case "in-progress":
        return "bg-blue-100 text-blue-700";
      case "completed":
        return "bg-green-100 text-green-700";
      default:
        return "bg-slate-100 text-slate-700";
    }
  };

  const getStatusLabel = (status: Milestone["status"]) => {
    switch (status) {
      case "not-started":
        return "Not Started";
      case "in-progress":
        return "In Progress";
      case "completed":
        return "Completed";
      default:
        return "Unknown";
    }
  };

  const openConfirmForComplete = (m: Milestone) => {
    setPending(m);
    setConfirmAction("complete");
    setConfirmOpen(true);
  };

  const handleDeleteClick = (m: Milestone) => {
    // DO NOT open any modal here; parent handles delete confirmation
    if (onDelete) {
      onDelete(m);
    } else {
      // fallback direct delete (no modal) — still safe but caller preferred
      axios
        .delete(`${apiBase}/tasks/${m.id}`)
        .then(() => {
          // refresh parent or reload
          if (onRefetch) onRefetch().catch(() => window.location.reload());
          else window.location.reload();
        })
        .catch((err) => {
          console.error("Delete failed", err);
          alert("Delete failed. Try again.");
        });
    }
  };

  const apiComplete = async () => {
    if (!pending) return;
    if (onComplete) {
      await onComplete(pending);
      return;
    }
    try {
      await axios.put(`${apiBase}/tasks/${pending.id}/complete`);
    } catch (err) {
      // fallback to generic update
      await axios.put(`${apiBase}/tasks/${pending.id}`, { status: "completed" });
    }
  };
  

  const handleSuccess = async () => {
    if (onRefetch) {
      try {
        await onRefetch();
        return;
      } catch (err) {
        console.error("onRefetch failed", err);
      }
    }
    // final fallback: reload page (this will refresh UI at /workflow?projectId=...)
    window.location.reload();
  };

  return (
    <>
      <div className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b-2 border-slate-200 bg-slate-50">
                <th className="text-left px-4 py-3 text-sm font-semibold text-slate-700">Milestone</th>
                <th className="text-left px-4 py-3 text-sm font-semibold text-slate-700">Estimated Hours</th>
                <th className="text-left px-4 py-3 text-sm font-semibold text-slate-700">Status</th>
                <th className="text-center px-4 py-3 text-sm font-semibold text-slate-700">Actions</th>
              </tr>
            </thead>

            <tbody className="bg-white divide-y divide-slate-100">
              {milestones.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center py-12 text-slate-500">
                    <Clock className="w-10 h-10 mx-auto mb-3 text-slate-300" />
                    <p className="font-medium">No milestones added yet.</p>
                    <p className="text-sm mt-1">Click "Add Milestone" to get started.</p>
                  </td>
                </tr>
              ) : (
                milestones.map((milestone) => {
                  const isCompleted = milestone.status === "completed";
                  return (
                    <tr key={milestone.id} className={`hover:bg-slate-50 transition-colors ${isCompleted ? "opacity-90" : ""}`}>
                      <td className="px-4 py-4">
                        <div>
                          <p className="font-semibold text-slate-900 mb-1">{labelFor(milestone)}</p>
                          {milestone.description && <p className="text-sm text-slate-500">{milestone.description}</p>}
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-slate-400" />
                          <span className="font-medium text-slate-700">{milestone.estimatedHours ?? 0} hrs</span>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${getStatusBadge(
                            milestone.status
                          )}`}
                        >
                          {getStatusLabel(milestone.status)}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center justify-center gap-2">
                          {isCompleted ? (
                            <>
                              <button
                                type="button"
                                disabled
                                aria-disabled
                                title="Completed"
                                className="p-2 rounded-lg bg-slate-100 text-slate-400 cursor-not-allowed"
                              >
                                <Edit2 className="w-5 h-5" />
                              </button>
                              <button
                                type="button"
                                disabled
                                aria-disabled
                                title="Completed"
                                className="p-2 rounded-lg bg-slate-100 text-slate-400 cursor-not-allowed"
                              >
                                <Trash2 className="w-5 h-5" />
                              </button>
                              <span title="Completed" className="p-2 rounded-lg bg-green-50 text-green-600">
                                <Check className="w-5 h-5" />
                              </span>
                            </>
                          ) : (userRole === "manager" || userRole === "admin") ? (
                            <>
                              <button
                                onClick={() => onEdit(milestone)}
                                className="p-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors"
                                title="Edit"
                              >
                                <Edit2 className="w-5 h-5" />
                              </button>

                              <button
                                onClick={() => handleDeleteClick(milestone)}
                                className="p-2 rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors"
                                title="Delete"
                              >
                                <Trash2 className="w-5 h-5" />
                              </button>

                              <button
                                onClick={() => openConfirmForComplete(milestone)}
                                className="p-2 rounded-lg bg-green-600 hover:bg-green-700 text-white transition-colors"
                                title="Mark as completed"
                              >
                                <Check className="w-5 h-5" />
                              </button>
                            </>
                          ) : (
                            <span className="text-sm text-slate-500">View Only</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmationModal
        isOpen={confirmOpen}
        title={`Complete "${pending ? labelFor(pending) : ""}" ?`}
        message="Completing will disable edits and deletions for this milestone."
        confirmText="Mark as completed"
        onConfirm={apiComplete}
        onSuccess={handleSuccess}
        onCancel={() => {
          setConfirmOpen(false);
          setPending(null);
          setConfirmAction(null);
        }}
      />
    </>
  );
};

export default MilestoneTable;
