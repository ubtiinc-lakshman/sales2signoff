import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { getApiBase } from "../config/api-helper";

type Mode = "add" | "edit";

interface Stage {
  id?: string;
  name?: string;
  startDate?: string | null;
  endDate?: string | null;
  owner?: string | null;
  remarks?: string | null;
  notes?: string | null;
  progress?: number;
  status?: string | null; 
}

interface Props {
  isOpen: boolean;
  mode: Mode; // "add" or "edit"
  stage?: Stage | null;
  apiBase?: string;
  onClose: () => void;
  onSubmit: (payload: any) => Promise<void> | void;
}

const DEFAULT_API = (import.meta as any)?.env?.VITE_API_BASE || getApiBase();

const StageModal: React.FC<Props> = ({ isOpen, mode, stage = null, apiBase = DEFAULT_API, onClose, onSubmit }) => {
  const isEdit = mode === "edit";

  const [name, setName] = useState(stage?.name ?? "");
  const [startDate, setStartDate] = useState<string | "">(stage?.startDate ?? "");
  const [endDate, setEndDate] = useState<string | "">(stage?.endDate ?? "");
  const [owner, setOwner] = useState(stage?.owner ?? "");
  const [remarks, setRemarks] = useState(stage?.remarks ?? stage?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<{ [k: string]: string | null }>({});
  const [status, setStatus] = useState(stage?.status ?? "pending");

  const computeNewStageStatus = (lastStatus: string | null | undefined) => {
  switch (lastStatus) {
    case "Closed":
      return "Disabled";

    case "Completed":
      return "In Progress";

    case "In Progress":
      return "Disabled";

    case "Disabled":
      return "Disabled";

    default:
      return "Not Started";
  }
};


useEffect(() => {
  if (isOpen && stage) {
    setName(stage.name ?? "");
    setStartDate(stage.startDate ?? "");
    setEndDate(stage.endDate ?? "");
    setOwner(stage.owner ?? "");
    setRemarks(stage.remarks ?? stage.notes ?? "");
    setStatus(stage.status ?? "Not Started");
    setErrors({});
  }
}, [isOpen, stage]);


  const validate = () => {
    const e: any = {};
    if (!name || !name.trim()) e.name = "Name is required";
    if (startDate && endDate) {
      try {
        const s = new Date(startDate);
        const ed = new Date(endDate);
        if (s > ed) e.date = "Start date cannot be after end date";
      } catch {}
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setSaving(true);
    setErrors({});
    const payload: any = {
      id: stage?.id,
      name: name.trim(),
      status: status,
      startDate: startDate === "" ? null : startDate,
      endDate: endDate === "" ? null : endDate,
      owner: owner || null,
      remarks: remarks || null,
    };
    try {
      // debug: ensure modal sends remarks to parent
      console.log("StageModal payload:", payload);
      const maybePromise = onSubmit(payload);
      if (maybePromise && typeof (maybePromise as any).then === "function") await maybePromise;
      onClose();
    } catch (err: any) {
      setErrors((prev) => ({ ...prev, submit: err?.message ?? "Save failed" }));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center px-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-8 py-5 border-b flex items-center gap-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">{isEdit ? "Edit Stage" : "Add Stage"}</h3>
                <p className="text-sm text-slate-500">Configure stage details and schedule</p>
              </div>
              <button onClick={onClose} className="ml-auto text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <motion.div className="px-8 py-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Name</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border-2 border-slate-200 px-4 py-3 focus:ring-2 focus:ring-blue-500"
                  placeholder="Stage name"
                />
                {errors.name && <div className="text-rose-600 text-sm mt-2">{errors.name}</div>}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Start Date</label>
                  <input
                    type="date"
                    value={startDate ?? ""}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-xl border-2 border-slate-200 px-4 py-3"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">End Date</label>
                  <input
                    type="date"
                    value={endDate ?? ""}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-xl border-2 border-slate-200 px-4 py-3"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Owner</label>
                <input
                  value={owner ?? ""}
                  onChange={(e) => setOwner(e.target.value)}
                  className="w-full rounded-xl border-2 border-slate-200 px-4 py-3"
                  placeholder="Owner name or email"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full rounded-xl border-2 border-slate-200 px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  disabled={stage?.status === "Completed" || stage?.status === "Closed"}
                >
                  <option value="Not Started">Not Started</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                  <option value="Closed">Closed</option>
                </select>
                {stage?.status === "Completed" || stage?.status === "Closed" ? (
                  <p className="text-xs text-amber-600 mt-1">Status locked — stage is frozen</p>
                ) : null}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Remarks (optional)</label>
                <textarea
                  value={remarks ?? ""}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full rounded-xl border-2 border-slate-200 px-4 py-3 min-h-[80px]"
                  placeholder="Optional remarks for this stage"
                />
              </div>

              {errors.submit && <div className="text-rose-600 text-sm">{errors.submit}</div>}
              {errors.date && <div className="text-rose-600 text-sm">{errors.date}</div>}
            </motion.div>

            <div className="px-8 py-5 bg-slate-50 border-t border-slate-200 flex justify-end gap-3">
              <button
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-white border-2 border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 transition-all"
                disabled={saving}
              >
                Cancel
              </button>

              <button
                onClick={handleSubmit}
                disabled={saving}
                className={`px-6 py-2.5 rounded-xl text-white font-semibold shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                  isEdit
                    ? "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
                    : "bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700"
                }`}
              >
                {saving ? (isEdit ? "Updating…" : "Creating…") : isEdit ? "Update Stage" : "Add Stage"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default StageModal;
