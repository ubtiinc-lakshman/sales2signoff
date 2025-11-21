import React, { useEffect, useState } from "react";
import axios from "axios";
import { X, Plus, Edit2, Clock } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { getApiBase } from "../config/api-helper";

type Mode = "add" | "edit";

export interface Milestone {
  id?: string;
  title?: string;
  name?: string;
  estimatedHours?: number | null;
  status?: "not_started" | "in_progress" | "completed" | string;
  stageId?: string | null;
  projectId?: string | null;
}

interface Props {
  isOpen: boolean;
  mode: Mode;
  milestone?: Milestone | null;
  stageId?: string | null;
  projectId?: string | null;
  apiBase?: string;
  onClose: () => void;
  onSaved?: (created?: any) => void; // receives canonical created/updated object
}

const DEFAULT_API = getApiBase();

const MilestoneModal: React.FC<Props> = ({
  isOpen,
  mode,
  milestone,
  stageId,
  projectId,
  apiBase = DEFAULT_API,
  onClose,
  onSaved,
}) => {
  const [title, setTitle] = useState("");
  const [estimatedHours, setEstimatedHours] = useState<number | "">("");
  const [status, setStatus] = useState<Milestone["status"]>("not_started");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode === "edit" && milestone) {
      const incoming = milestone.name ?? milestone.title ?? "";
      setTitle(incoming);
      setEstimatedHours(
        milestone.estimatedHours !== undefined && milestone.estimatedHours !== null
          ? milestone.estimatedHours
          : ""
      );
      setStatus(
        milestone.status === "completed"
          ? "completed"
          : milestone.status === "in_progress" || milestone.status === "in-progress"
          ? "in_progress"
          : "not_started"
      );
    } else {
      setTitle("");
      setEstimatedHours("");
      setStatus("not_started");
      setError(null);
    }
  }, [isOpen, mode, milestone]);

  const validate = () => {
    if (!title || !title.trim()) {
      setError("Please enter a title.");
      return false;
    }
    if (estimatedHours !== "" && Number(estimatedHours) < 0) {
      setError("Estimated hours must be 0 or greater.");
      return false;
    }
    setError(null);
    return true;
  };

  const buildCanonicalFrom = (raw: any, payload: any) => {
    const id = raw?.id ?? payload?.id ?? `temp-${Date.now()}`;
    const nameVal = raw?.name ?? raw?.title ?? payload?.name ?? payload?.title ?? null;
    return {
      id,
      name: nameVal,
      title: raw?.title ?? raw?.name ?? payload?.title ?? payload?.name ?? nameVal,
      estimatedHours: raw?.estimatedHours ?? raw?.estimated_hours ?? payload?.estimatedHours ?? 0,
      status: raw?.status ?? payload?.status ?? "not_started",
      stageId: raw?.stageId ?? raw?.stage_id ?? payload?.stageId ?? null,
      projectId: raw?.projectId ?? raw?.project_id ?? payload?.projectId ?? null,
      raw: raw ?? payload,
    };
  };

  const tryFetchById = async (id: string | number) => {
    try {
      const fetchRes = await axios.get(`${apiBase}/tasks/${id}`);
      if (fetchRes?.data && Object.keys(fetchRes.data).length) return fetchRes.data;
    } catch (err) {
      // ignore fetch errors; caller will fallback to payload-based object
    }
    return null;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    setError(null);

    const finalStageId = stageId ?? milestone?.stageId ?? null;
    const finalProjectId = projectId ?? milestone?.projectId ?? null;

    if (!finalStageId) {
      setError("Stage is missing. Open Add Milestone from a stage card or select a stage first.");
      setSaving(false);
      return;
    }

    const payload: any = {
      name: (title || "").trim(),
      title: (title || "").trim(),
      estimatedHours: estimatedHours === "" ? null : Number(estimatedHours),
      status: status === "completed" ? "completed" : status === "in_progress" ? "in_progress" : "not_started",
      stageId: finalStageId,
      projectId: finalProjectId,
    };

    // debug logs
    // eslint-disable-next-line no-console
    console.log("[MilestoneModal] sending payload:", payload);

    try {
      const res =
        mode === "add"
          ? await axios.post(`${apiBase}/tasks/`, payload)
          : await axios.put(`${apiBase}/tasks/${milestone?.id}`, payload);

      // eslint-disable-next-line no-console
      console.log("[MilestoneModal] server response:", res?.status, res?.data);

      // Prefer server returned object if it exists and is non-empty
      let returned = res?.data && Object.keys(res.data).length ? res.data : null;

      // If returned exists but name is null/empty, try fetching canonical record by id
      if (returned && (returned.name == null || returned.name === "")) {
        const idFromReturned = returned.id ?? null;
        if (idFromReturned) {
          const fetched = await tryFetchById(idFromReturned);
          if (fetched) returned = fetched;
        }
      }

      // If server returned nothing useful, fallback to payload + generated id
      const createdId = returned?.id ?? res?.data?.id ?? res?.headers?.location ?? `temp-${Date.now()}`;

      // Build canonical object prioritizing server-returned fields, then payload
      const canonical = buildCanonicalFrom(returned ?? res?.data ?? null, { ...payload, id: createdId });

      // Replace temp in parent and broadcast authoritative state:
      // 1) Ensure parent receives the final server object
      if (onSaved) {
        // If server returned authoritative object, pass that; else pass canonical
        const toPass = returned ?? res?.data ?? canonical;
        onSaved(toPass);
      }

      // 2) Ensure backend recalculates and persists stage progress/status
      try {
        // Use server stageId if available, else payload.stageId
        const stageToRecalc = returned?.stageId ?? payload.stageId;
        if (stageToRecalc) {
          await axios.post(`${apiBase}/stages/${stageToRecalc}/recalc`);
        }
      } catch (e) {
        // ignore recalc failure; we'll still try to re-fetch
        // eslint-disable-next-line no-console
        console.warn("[MilestoneModal] recalc failed:", e);
      }

      // 3) Re-fetch stages for the project (so UI shows updated progress immediately)
      try {
        const pid = returned?.projectId ?? payload.projectId ?? finalProjectId;
        if (pid) {
          const stagesRes = await axios.get(`${apiBase}/stages/by-project/${pid}`);
          // dispatch event with stages payload so listeners can update without guessing
          try {
            window.dispatchEvent(
              new CustomEvent("workflow:updated", { detail: { projectId: pid, stages: stagesRes.data } })
            );
          } catch {
            // fallback: simple event
            window.dispatchEvent(new CustomEvent("workflow:updated", { detail: { projectId: pid } }));
          }
        } else {
          // no project id; still dispatch generic update
          window.dispatchEvent(new CustomEvent("workflow:updated", { detail: {} }));
        }
      } catch (e) {
        // On fetch error, still dispatch the generic event so parent decides what to do
        window.dispatchEvent(new CustomEvent("workflow:updated", { detail: { projectId: finalProjectId } }));
        // eslint-disable-next-line no-console
        console.warn("[MilestoneModal] stages re-fetch failed:", e);
      }

      // close modal
      onClose();
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.error("[MilestoneModal] save error:", err);
      const detail = err?.response?.data?.detail ?? err?.response?.data ?? err?.message;
      setError(typeof detail === "string" ? detail : JSON.stringify(detail));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 px-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-blue-50 text-blue-600">
                {mode === "edit" ? <Edit2 className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
              </div>
              <div>
                <h3 className="text-lg font-semibold text-slate-900">{mode === "edit" ? "Edit Milestone" : "Add Milestone"}</h3>
                <p className="text-sm text-slate-500">Simple task entry — title, hours, status.</p>
              </div>
              <button onClick={onClose} className="ml-auto text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Title</label>
                <input
                  className="w-full border-2 border-slate-200 rounded-lg px-3 py-2"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Estimated Hours</label>
                  <input
                    type="number"
                    min={0}
                    className="w-full border-2 border-slate-200 rounded-lg px-3 py-2"
                    value={estimatedHours as any}
                    onChange={(e) => setEstimatedHours(e.target.value === "" ? "" : Number(e.target.value))}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Status</label>
                  <select
                    className="w-full border-2 border-slate-200 rounded-lg px-3 py-2"
                    value={status ?? "not_started"}
                    onChange={(e) =>
                      setStatus(e.target.value === "completed" ? "completed" : e.target.value === "in_progress" ? "in_progress" : "not_started")
                    }
                  >
                    <option value="not_started">Not Started</option>
                    <option value="in_progress">In Progress</option>
                  </select>
                </div>
              </div>

              {error && <div className="text-sm text-rose-600">{error}</div>}
            </div>

            <div className="px-6 py-4 border-t flex justify-end gap-3">
              <button onClick={onClose} className="px-4 py-2 rounded-lg bg-white border border-slate-200">
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white disabled:opacity-60"
              >
                {saving ? "Saving…" : mode === "edit" ? "Update" : "Create"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default MilestoneModal;
