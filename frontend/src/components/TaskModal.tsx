import React, { useState, useEffect } from "react";
import { X, Check } from "lucide-react";

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  task?: any;
  projects?: any[]; // array of { id, name }
  stages?: any[]; // array of { id, name, projectId }
  users?: any[]; // array of { id, name, email, role, avatar }
  onSave: (payload: any) => Promise<void>;
  saving?: boolean;
}

export default function TaskModal({
  isOpen,
  onClose,
  task,
  projects = [],
  stages = [],
  users = [],
  onSave,
  saving = false,
}: TaskModalProps) {
  const [step, setStep] = useState(1);
  const totalSteps = 3;

  const emptyForm = {
    name: "",
    stageId: "",
    projectId: "",
    priority: "medium",
    startDate: "",
    dueDate: "",
    estimatedHours: "",
  };

  const [formData, setFormData] = useState<any>(emptyForm);
  const [selectedAssignees, setSelectedAssignees] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Reset when modal opens
  useEffect(() => {
    if (isOpen) {
      setStep(1);
    }
  }, [isOpen]);

  // Populate form + assignees when editing or opening new
  useEffect(() => {
    if (task) {
      setFormData({
        name: task.name ?? "",
        stageId: task.stageId ?? "",
        projectId: task.projectId ?? "",
        priority: task.priority ?? "medium",
        startDate: task.startDate ?? "",
        dueDate: task.dueDate ?? "",
        estimatedHours: task.estimatedHours ?? "",
      });

      // task.assignedToList expected from API: array of user objects
      setSelectedAssignees((task.assignedToList || []).map((u: any) => u.id));
    } else {
      setFormData(emptyForm);
      setSelectedAssignees([]);
    }
    setErrors({});
  }, [task, isOpen]);

  if (!isOpen) return null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev: any) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const toggleAssignee = (id: string) => {
    setSelectedAssignees((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const validateStep = (currentStep: number) => {
    const nextErrors: Record<string, string> = {};
    if (currentStep === 1) {
      if (!formData.name?.trim()) nextErrors.name = "Task name is required";
      if (!formData.projectId) nextErrors.projectId = "Project is required";
      if (!formData.stageId) nextErrors.stageId = "Stage is required";
    }
    if (currentStep === 2) {
      if (formData.startDate && formData.dueDate && formData.startDate > formData.dueDate)
        nextErrors.dates = "Start date must be before due date";
      if (formData.estimatedHours && Number(formData.estimatedHours) < 0)
        nextErrors.estimatedHours = "Estimated hours must be >= 0";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleNext = (e: React.MouseEvent) => {
    e.preventDefault();
    if (validateStep(step)) setStep((s) => Math.min(s + 1, totalSteps));
  };

  const handlePrev = (e: React.MouseEvent) => {
    e.preventDefault();
    setStep((s) => Math.max(s - 1, 1));
  };

  const handleSubmit = async (e: React.MouseEvent) => {
    e.preventDefault();
    const ok1 = validateStep(1);
    const ok2 = validateStep(2);
    if (!ok1 || !ok2) {
      if (!ok1) setStep(1);
      else setStep(2);
      return;
    }

    const payload: any = {
      ...task, // existing fields for edit (includes id)
      name: (formData.name || "").trim(),
      projectId: formData.projectId || undefined,
      stageId: formData.stageId || undefined,
      priority: formData.priority || "medium",
      startDate: formData.startDate || undefined,
      dueDate: formData.dueDate || undefined,
      estimatedHours:
        formData.estimatedHours === "" || formData.estimatedHours === null
          ? undefined
          : Number(formData.estimatedHours),
      // include assignedToList as array of user ids (backend will normalize)
      assignedToList: selectedAssignees,
    };

    try {
      await onSave(payload);
      setStep(1);
      onClose();
    } catch (err) {
      setErrors({ submit: "Failed to save task. Please try again." });
      console.error("Task save failed", err);
    }
  };

  const handleClose = () => {
    setStep(1);
    onClose();
  };

  // helper to show selected user objects
  const selectedUsers = users.filter((u) => selectedAssignees.includes(u.id));

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center items-center z-50 p-4">
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-xl overflow-hidden animate-fadeIn">
        {/* Header */}
        <div className="flex justify-between items-center p-5 border-b border-slate-200">
          <h2 className="text-xl font-semibold text-slate-900">{task ? "Edit Task" : "Create New Task"}</h2>
          <button onClick={handleClose} className="p-2 rounded hover:bg-slate-100">
            <X className="w-5 h-5 text-slate-600" />
          </button>
        </div>

        {/* Stepper */}
        <div className="px-6 py-4 flex items-center justify-between">
          {[1, 2, 3].map((s, i) => (
            <div key={s} className="flex items-center flex-1">
              <div
                className={`w-8 h-8 flex items-center justify-center rounded-full font-medium text-sm ${
                  s === step ? "bg-blue-600 text-white" : s < step ? "bg-green-500 text-white" : "bg-slate-200 text-slate-500"
                }`}
              >
                {s < step ? <Check className="w-4 h-4" /> : s}
              </div>
              {i < totalSteps - 1 && <div className={`flex-1 h-[2px] mx-2 rounded-full ${s < step ? "bg-green-500" : "bg-slate-200"}`} />}
            </div>
          ))}
        </div>

        {/* Form Body */}
        <form className="p-6 space-y-8" onSubmit={(e) => e.preventDefault()}>
          {step === 1 && (
            <div>
              <h3 className="text-slate-800 font-semibold mb-4">Task Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <input
                    type="text"
                    name="name"
                    placeholder="Task Name"
                    value={formData.name}
                    onChange={handleChange}
                    className={`border rounded-lg p-3 focus:ring-2 focus:ring-blue-500 w-full ${errors.name ? "border-red-400" : "border-slate-300"}`}
                    required
                  />
                  {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
                </div>

                <div>
                  <select
                    name="projectId"
                    value={formData.projectId}
                    onChange={handleChange}
                    className={`border rounded-lg p-3 focus:ring-2 focus:ring-blue-500 w-full ${errors.projectId ? "border-red-400" : "border-slate-300"}`}
                    required
                  >
                    <option value="">Select Project</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  {errors.projectId && <p className="text-xs text-red-500 mt-1">{errors.projectId}</p>}
                </div>

                <div>
                  <select
                    name="stageId"
                    value={formData.stageId}
                    onChange={handleChange}
                    className={`border rounded-lg p-3 focus:ring-2 focus:ring-blue-500 w-full ${errors.stageId ? "border-red-400" : "border-slate-300"}`}
                    required
                  >
                    <option value="">Select Stage</option>
                    {stages
                      .filter((s) => !formData.projectId || s.projectId === formData.projectId)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                  </select>
                  {errors.stageId && <p className="text-xs text-red-500 mt-1">{errors.stageId}</p>}
                </div>

                {/* People picker */}
                <div>
                  <label className="text-sm font-medium mb-2 block">Assign People</label>

                  {/* Selected chips */}
                  <div className="flex flex-wrap gap-2 mb-2">
                    {selectedUsers.length > 0 ? (
                      selectedUsers.map((u) => (
                        <div key={u.id} className="flex items-center gap-2 px-2 py-1 bg-slate-100 rounded-full text-sm">
                          <img src={u.avatar || "/avatar-placeholder.png"} alt={u.name} className="w-5 h-5 rounded-full object-cover" />
                          <span>{u.name}</span>
                          <button
                            onClick={() => toggleAssignee(u.id)}
                            type="button"
                            className="ml-1 text-slate-400 hover:text-slate-600"
                            aria-label={`Remove ${u.name}`}
                          >
                            ×
                          </button>
                        </div>
                      ))
                    ) : (
                      <div className="text-xs text-slate-400">No one selected</div>
                    )}
                  </div>

                  {/* Compact list (checkboxes) */}
                  <div className="max-h-40 overflow-auto border rounded p-2">
                    {users.map((u) => (
                      <label key={u.id} className="flex items-center gap-2 p-1 rounded hover:bg-slate-50">
                        <input type="checkbox" checked={selectedAssignees.includes(u.id)} onChange={() => toggleAssignee(u.id)} />
                        <img src={u.avatar || "/avatar-placeholder.png"} alt={u.name} className="w-6 h-6 rounded-full object-cover" />
                        <div className="text-sm">
                          <div className="font-medium text-slate-700">{u.name}</div>
                          <div className="text-xs text-slate-400">{u.role}</div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <h3 className="text-slate-800 font-semibold mb-4">Priority & Timeline</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <select name="priority" value={formData.priority} onChange={handleChange} className="border rounded-lg p-3 focus:ring-2 focus:ring-blue-500 w-full border-slate-300">
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>

                <input type="number" min={0} name="estimatedHours" placeholder="Estimated Hours" value={formData.estimatedHours} onChange={handleChange}
                  className={`border rounded-lg p-3 focus:ring-2 focus:ring-blue-500 w-full ${errors.estimatedHours ? "border-red-400" : "border-slate-300"}`} />
                {errors.estimatedHours && <p className="text-xs text-red-500 mt-1">{errors.estimatedHours}</p>}

                <div>
                  <label className="text-sm text-slate-600 mb-1 block">Start Date</label>
                  <input type="date" name="startDate" value={formData.startDate} onChange={handleChange} className="border rounded-lg p-3 w-full focus:ring-2 focus:ring-blue-500 border-slate-300" />
                </div>

                <div>
                  <label className="text-sm text-slate-600 mb-1 block">Due Date</label>
                  <input type="date" name="dueDate" value={formData.dueDate} onChange={handleChange} className="border rounded-lg p-3 w-full focus:ring-2 focus:ring-blue-500 border-slate-300" />
                </div>

                {errors.dates && <p className="text-xs text-red-500 mt-1 col-span-2">{errors.dates}</p>}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="text-center py-4">
              <h3 className="text-slate-800 font-semibold mb-4">Review Task Details</h3>
              <p className="text-slate-600 text-sm mb-4">Please verify all information before saving the task.</p>
              <div className="border border-slate-200 rounded-lg p-4 text-left text-sm space-y-2">
                <p><strong>Task:</strong> {formData.name || "-"}</p>
                <p><strong>Project:</strong> {projects.find((p) => p.id === formData.projectId)?.name || "-"}</p>
                <p><strong>Stage:</strong> {stages.find((s) => s.id === formData.stageId)?.name || "-"}</p>
                <p><strong>Assigned To:</strong> {selectedUsers.map((u) => u.name).join(", ") || "-"}</p>
                <p><strong>Priority:</strong> {formData.priority || "-"}</p>
                <p><strong>Start:</strong> {formData.startDate || "-"}</p>
                <p><strong>Due:</strong> {formData.dueDate || "-"}</p>
                <p><strong>Est. Hours:</strong> {formData.estimatedHours || "-"}</p>
                {errors.submit && <p className="text-xs text-red-500 mt-2">{errors.submit}</p>}
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="flex justify-between pt-4 border-t border-slate-200">
            {step > 1 ? (
              <button type="button" onClick={handlePrev} className="px-6 py-2 rounded-lg text-slate-600 border border-slate-300 hover:bg-slate-100 transition" disabled={saving}>
                ← Previous
              </button>
            ) : (
              <div />
            )}

            {step < totalSteps ? (
              <button type="button" onClick={handleNext} className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition" disabled={saving}>
                Next →
              </button>
            ) : (
              <button type="button" onClick={handleSubmit} className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition" disabled={saving}>
                {saving ? "Saving..." : task ? "Save Changes" : "Create Task"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
