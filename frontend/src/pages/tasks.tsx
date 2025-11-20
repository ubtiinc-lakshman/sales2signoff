import React, { useState, useEffect, useMemo } from "react";
import {
  User as UserIcon,
  Plus,
  Filter,
  Calendar,
  CheckCircle,
  Zap,
  Users,
  Edit2,
  Trash2,
  X,
  Upload,
} from "lucide-react";
import axios from "axios";
import TaskModal from "@/components/TaskModal";
import { User } from "@shared/api";

interface TasksProps {
  currentUser: User | null;
}

const API_BASE = "http://localhost:8000";

export default function Tasks({ currentUser }: TasksProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<any>(null);

  const [tasks, setTasks] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [stages, setStages] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Upload modal states
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [selectedTaskForUpload, setSelectedTaskForUpload] = useState<any>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Modal states
  const [isPeopleModalOpen, setIsPeopleModalOpen] = useState(false);
  const [isDateModalOpen, setIsDateModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<any>(null);

  // Filters
  const [filters, setFilters] = useState({
    projectName: "",
    stageName: "",
    taskName: "",
    startDate: "",
    endDate: "",
  });
  const [showFilters, setShowFilters] = useState(true);

  useEffect(() => {
    const loadAll = async () => {
      setLoading(true);
      setError(null);
      try {
        const [tRes, pRes, sRes, uRes] = await Promise.all([
          axios.get(`${API_BASE}/tasks/`),
          axios.get(`${API_BASE}/projects/`),
          axios.get(`${API_BASE}/stages/`),
          axios.get(`${API_BASE}/users/`),
        ]);
        setTasks(tRes.data || []);
        setProjects(pRes.data || []);
        setStages(sRes.data || []);
        setUsers(uRes.data || []);
      } catch (err: any) {
        console.error("Load error", err);
        setError("Failed to load data from server");
      } finally {
        setLoading(false);
      }
    };

    loadAll();
  }, []);

  const refreshTasks = async () => {
    try {
      const res = await axios.get(`${API_BASE}/tasks/`);
      setTasks(res.data || []);
    } catch (err) {
      console.error("Failed to refresh tasks", err);
    }
  };

  const createTask = async (payload: any) => {
    setSaving(true);
    try {
      await axios.post(`${API_BASE}/tasks/`, payload);
      await refreshTasks();
    } finally {
      setSaving(false);
    }
  };

  const updateTask = async (id: string, payload: any) => {
    setSaving(true);
    try {
      await axios.put(`${API_BASE}/tasks/${id}`, payload);
      await refreshTasks();
    } finally {
      setSaving(false);
    }
  };

  const deleteTask = async (id: string) => {
    if (!confirm("Delete this task?")) return;
    try {
      await axios.delete(`${API_BASE}/tasks/${id}`);
      setTasks((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      console.error("Delete failed", err);
      alert("Failed to delete task");
    }
  };

  // Modal helpers
  const handleEdit = (task: any) => {
    setEditingTask(task);
    setIsModalOpen(true);
  };
  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingTask(null);
  };

  const openPeopleModal = (task: any) => {
    setSelectedTask(task);
    setIsPeopleModalOpen(true);
  };
  const closePeopleModal = () => {
    setSelectedTask(null);
    setIsPeopleModalOpen(false);
  };

  const openDateModal = (task: any) => {
    setSelectedTask(task);
    setIsDateModalOpen(true);
  };
  const closeDateModal = () => {
    setSelectedTask(null);
    setIsDateModalOpen(false);
  };

  // Upload modal helpers
  const openUploadModal = (task: any) => {
    setSelectedTaskForUpload(task);
    setUploadFile(null);
    setIsUploadModalOpen(true);
  };
  const closeUploadModal = () => {
    setSelectedTaskForUpload(null);
    setUploadFile(null);
    setIsUploadModalOpen(false);
    setUploading(false);
  };

  const handleUpload = async () => {
    if (!selectedTaskForUpload) return;
    if (!uploadFile) {
      alert("Please choose a PDF to upload");
      return;
    }
    const form = new FormData();
    form.append("file", uploadFile, uploadFile.name);
    form.append("projectId", selectedTaskForUpload.projectId || "");
    form.append("resourceType", "task");
    form.append("resourceId", selectedTaskForUpload.id);

    try {
      setUploading(true);
      await axios.post(`${API_BASE}/documents/`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      // ensure backend changes are visible
      await refreshTasks();
      await new Promise((r) => setTimeout(r, 120));
      alert("Upload successful");
      closeUploadModal();
    } catch (err) {
      console.error("Upload failed:", err);
      alert("Upload failed");
      setUploading(false);
    }
  };

  // Filters
  const handleFilterChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };
  const clearFilters = () =>
    setFilters({ projectName: "", stageName: "", taskName: "", startDate: "", endDate: "" });

  // Getters
  const getProjectName = (projectId?: string) =>
    projects.find((p) => p.id === projectId)?.name || "Unknown";
  const getStageName = (stageId?: string) => stages.find((s) => s.id === stageId)?.name || "Unknown";

  const getStatusColor = (status: string) => {
    const colors: Record<string, { bg: string; text: string; icon: any }> = {
      pending: { bg: "bg-gray-100", text: "text-gray-700", icon: null },
      in_progress: { bg: "bg-blue-100", text: "text-blue-700", icon: Zap },
      completed: { bg: "bg-green-100", text: "text-green-700", icon: CheckCircle },
    };
    return colors[status] || colors.pending;
  };

  const getStatusLabel = (status: string) =>
    status === "pending" ? "Pending" : status === "in_progress" ? "In Progress" : "Completed";

  const filteredTasks = useMemo(() => {
    let result = tasks.slice();

    if (filters.projectName) {
      result = result.filter((t) =>
        getProjectName(t.projectId).toLowerCase().includes(filters.projectName.toLowerCase())
      );
    }
    if (filters.stageName) {
      result = result.filter((t) =>
        getStageName(t.stageId).toLowerCase().includes(filters.stageName.toLowerCase())
      );
    }
    if (filters.taskName) {
      result = result.filter((t) => (t.name || "").toLowerCase().includes(filters.taskName.toLowerCase()));
    }
    if (filters.startDate) {
      result = result.filter((t) => (t.startDate || "") >= filters.startDate);
    }
    if (filters.endDate) {
      result = result.filter((t) => (t.dueDate || "") <= filters.endDate);
    }

    return result;
  }, [tasks, projects, stages, filters]);

  // Handler passed to TaskModal for create/update
  const handleSaveFromModal = async (payload: any) => {
    try {
      if (payload.id) {
        await updateTask(payload.id, payload);
      } else {
        await createTask(payload);
      }
      handleCloseModal();
    } catch (err) {
      console.error("Save failed", err);
      alert("Failed to save task");
    }
  };

  // UI
  if (loading) {
    return (
      <div className="py-8">
        <div className="text-center text-slate-600">Loading tasks…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-8">
        <div className="text-center text-red-600">{error}</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 relative pb-20 md:pb-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Tasks</h1>
          <p className="text-slate-600 mt-1 text-sm">Manage and track all project tasks</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowFilters((prev) => !prev)}
            className="flex items-center gap-2 px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100 transition-all duration-300"
          >
            <Filter className="w-4 h-4" />
            {showFilters ? "Hide Filters" : "Show Filters"}
          </button>

          <button
            onClick={() => setIsModalOpen(true)}
            className="hidden sm:flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all duration-300 shadow-md hover:shadow-lg font-semibold"
          >
            <Plus className="w-5 h-5" />
            New Task
          </button>
        </div>
      </div>

      {/* Filters */}
      <div
        className={`transition-all duration-500 ease-in-out overflow-hidden ${
          showFilters ? "max-h-[500px] opacity-100 mt-2" : "max-h-0 opacity-0"
        }`}
      >
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6">
          <div className="grid grid-cols-1 md:grid-cols-6 gap-4 items-end">
            <div className="flex flex-col">
              <label className="text-xs font-semibold text-slate-600 mb-1">Project Name</label>
              <input
                type="text"
                name="projectName"
                placeholder="Search project..."
                value={filters.projectName}
                onChange={handleFilterChange}
                className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-xs font-semibold text-slate-600 mb-1">Stage Name</label>
              <input
                type="text"
                name="stageName"
                placeholder="Search stage..."
                value={filters.stageName}
                onChange={handleFilterChange}
                className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-col">
              <label className="text-xs font-semibold text-slate-600 mb-1">Task Name</label>
              <input
                type="text"
                name="taskName"
                placeholder="Search task..."
                value={filters.taskName}
                onChange={handleFilterChange}
                className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-col">
              <label className="text-xs font-semibold text-slate-600 mb-1">Start Date</label>
              <input
                type="date"
                name="startDate"
                value={filters.startDate}
                onChange={handleFilterChange}
                className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-col">
              <label className="text-xs font-semibold text-slate-600 mb-1">End Date</label>
              <input
                type="date"
                name="endDate"
                value={filters.endDate}
                onChange={handleFilterChange}
                className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end">
              <button
                onClick={clearFilters}
                className="self-end text-xs text-slate-600 hover:text-red-600 px-3 py-2"
              >
                Clear Filters
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                {[
                  "Task Name",
                  "Project Name",
                  "Stage Name",
                  "Assigned To",
                  "Dates",
                  "Status",
                  "Upload",
                  "Actions",
                ].map((col) => (
                  <th
                    key={col}
                    className="px-6 py-3 text-left text-xs font-semibold text-slate-700 uppercase tracking-wider whitespace-nowrap"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200">
              {filteredTasks.map((task, idx) => {
                const statusColor = getStatusColor(task.status);
                const StatusIcon = statusColor.icon;

                // --- attachment / download href computation (inside row map)
                const attachments = task.attachments || [];
                const pdfUrlFromField = task.pdfUrl || null;
                const firstAttachment =
                  attachments.find((a: any) => (a.type || "").toLowerCase() === "application/pdf") ||
                  attachments[0] ||
                  null;
                const downloadHref = pdfUrlFromField
                  ? `${API_BASE}${pdfUrlFromField}`
                  : firstAttachment
                  ? `${API_BASE}${firstAttachment.url}`
                  : null;
                // temporary debug (uncomment if needed)
                // console.log("ROW", task.id, "pdfUrl:", task.pdfUrl, "attachments:", task.attachments, "downloadHref:", downloadHref);

                return (
                  <tr
                    key={task.id}
                    className={`hover:bg-slate-50 transition-colors ${
                      idx % 2 === 0 ? "bg-white" : "bg-slate-50/30"
                    }`}
                  >
                    <td className="px-6 py-3 text-sm font-semibold text-slate-900">
                      {task.name}
                    </td>
                    <td className="px-6 py-3 text-sm text-slate-600">{getProjectName(task.projectId)}</td>
                    <td className="px-6 py-3 text-sm text-slate-600">{getStageName(task.stageId)}</td>

                    {/* Assigned */}
                    <td className="px-6 py-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <div className="flex -space-x-2">
                          {(task.assignedToList || []).slice(0, 3).map((u: any) => (
                            <img
                              key={u.id}
                              src={u.avatar || "/avatar-placeholder.png"}
                              alt={u.name}
                              className="w-6 h-6 rounded-full border-2 border-white object-cover"
                            />
                          ))}
                        </div>
                        {(task.assignedToList || []).length > 3 && (
                          <span className="text-xs text-slate-500">+{(task.assignedToList || []).length - 3}</span>
                        )}
                        <button
                          onClick={() => openPeopleModal(task)}
                          className="p-2 rounded-full hover:bg-slate-100 transition ml-2"
                          title="View / Edit assignees"
                        >
                          <Users className="w-4 h-4 text-blue-600" />
                        </button>
                      </div>
                    </td>

                    {/* Dates */}
                    <td className="px-6 py-3 text-center">
                      <button
                        onClick={() => openDateModal(task)}
                        className="p-2 rounded-full hover:bg-slate-100 transition"
                      >
                        <Calendar className="w-5 h-5 text-slate-700" />
                      </button>
                    </td>

                    {/* Status */}
                    <td className="px-6 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${statusColor.bg} ${statusColor.text}`}
                      >
                        {StatusIcon && <StatusIcon className="w-3 h-3" />}
                        {getStatusLabel(task.status)}
                      </span>
                    </td>

                    {/* Upload column */}
                    <td className="px-6 py-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => openUploadModal(task)}
                          className="p-2 rounded-full hover:bg-slate-100 transition"
                          title="Upload"
                        >
                          <Upload className="w-5 h-5 text-blue-600" />
                        </button>

                        {downloadHref ? (
                          <a
                            href={downloadHref}
                            target="_blank"
                            rel="noreferrer"
                            className="text-sm text-slate-700 underline"
                          >
                            Download
                          </a>
                        ) : null}
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="px-6 py-3 flex items-center gap-3">
                      <button
                        onClick={() => handleEdit(task)}
                        className="p-2 text-blue-600 hover:bg-blue-50 rounded-full transition"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => deleteTask(task.id)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-full transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filteredTasks.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-6 text-center text-sm text-slate-500">
                    No tasks found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Assigned Members Modal */}
      {isPeopleModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white w-full max-w-md rounded-xl shadow-xl p-6 relative">
            <button onClick={closePeopleModal} className="absolute top-3 right-3 text-slate-400 hover:text-slate-700">
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center justify-between">
              <span>Assigned Members</span>
              <button
                onClick={() => {
                  setIsPeopleModalOpen(false);
                  setEditingTask(selectedTask);
                  setIsModalOpen(true);
                }}
                className="text-xs px-3 py-1 rounded bg-blue-50 text-blue-600 border border-blue-100"
              >
                Edit
              </button>
            </h2>

            <div className="space-y-3">
              {selectedTask?.assignedToList?.length ? (
                selectedTask.assignedToList.map((person: any, idx: number) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between bg-slate-50 p-2 rounded-lg border border-slate-200"
                  >
                    <div className="flex items-center gap-2">
                      <img src={person.avatar || "/avatar-placeholder.png"} alt={person.name} className="w-6 h-6 rounded-full object-cover" />
                      <div>
                        <div className="text-sm font-medium text-slate-700">{person.name}</div>
                        <div className="text-xs text-slate-400">{person.email}</div>
                      </div>
                    </div>
                    <span className="text-xs text-slate-500">{person.role}</span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500 italic">No members assigned.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Upload Modal */}
      {isUploadModalOpen && selectedTaskForUpload && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white w-full max-w-md rounded-xl shadow-xl p-6 relative">
            <button
              onClick={closeUploadModal}
              className="absolute top-3 right-3 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Upload Files</h2>

            <input
              type="file"
              accept="application/pdf"
              onChange={(e) =>
                setUploadFile(e.target.files && e.target.files[0] ? e.target.files[0] : null)
              }
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />

            <button
              onClick={handleUpload}
              disabled={uploading}
              className="mt-5 w-full py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition disabled:opacity-60"
            >
              {uploading ? "Uploading..." : "Upload"}
            </button>
          </div>
        </div>
      )}

      {/* Task Dates Modal */}
      {isDateModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white w-full max-w-sm rounded-xl shadow-xl p-6 relative text-sm text-slate-700">
            <button onClick={closeDateModal} className="absolute top-3 right-3 text-slate-400 hover:text-slate-700">
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Task Dates</h2>

            <div className="space-y-3">
              <div className="flex justify-between border-b pb-2">
                <span className="font-medium">Start Date:</span>
                <span>{selectedTask?.startDate || "Not Set"}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium">End Date:</span>
                <span>{selectedTask?.dueDate || "Not Set"}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Task Modal */}
      <TaskModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        task={editingTask}
        projects={projects}
        stages={stages}
        users={users}
        onSave={handleSaveFromModal}
        saving={saving}
      />
    </div>
  );
}
