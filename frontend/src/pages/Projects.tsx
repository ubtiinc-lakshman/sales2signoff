// src/pages/Projects.tsx
import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Edit,
  Trash2,
  Briefcase,
  Users,
  Zap,
  AlertCircle,
  CheckCircle,
  Calendar,
  Filter,
  X,
  Flag,
  Lock,
  Check,
  ClipboardCheck,
} from "lucide-react";
import ProjectModal from "@/components/ProjectModal";
import { getApiBase } from "../config/api-helper";

interface ProjectsProps {
  currentUser: any;
}

// Adjust to your backend URL
const API_BASE = getApiBase();

function StageListInline({ 
  projectId, 
  onStageClick 
}: { 
  projectId: string; 
  onStageClick: (stage: any) => void 
}) {
  const [stagesForProject, setStagesForProject] = useState<any[]>([]);
  const [loadingStages, setLoadingStages] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoadingStages(true);
      try {
        const res = await axios.get(`${API_BASE}/stages/by-project/${projectId}`).catch(() => ({ data: [] }));
        if (!alive) return;
        const rows = Array.isArray(res.data) ? res.data : res.data?.stages ?? [];
        setStagesForProject(rows);
      } catch (err) {
        console.error("StageListInline load error", err);
        setStagesForProject([]);
      } finally {
        if (alive) setLoadingStages(false);
      }
    })();
    return () => { alive = false; };
  }, [projectId]);

  if (loadingStages) {
    return <div className="text-sm text-slate-500">Loading stages…</div>;
  }

  return (
    <div className="flex items-center justify-between w-full">
      {stagesForProject.map((s: any, index: number) => {
        const status = (s.status || "").trim();

        // Determine circle color based on actual stage status
        let circleClasses = "border-gray-300 bg-gray-100 text-gray-400";
        if (status === "Completed") {
          circleClasses = "bg-green-100 border-green-500 text-green-600";
        } else if (status === "In Progress") {
          circleClasses = "bg-yellow-100 border-yellow-500 text-yellow-700"; // Yellow
        } else if (status === "Closed") {
          circleClasses = "bg-red-100 border-red-500 text-red-600"; // Red
        }

        // Determine if previous stage is completed → green line
        const prevStage = index > 0 ? stagesForProject[index - 1] : null;
        const prevCompleted = prevStage?.status === "Completed";

        return (
          <div
            key={s.id}
            className="flex flex-col items-center relative w-full cursor-pointer"
            onClick={() => onStageClick({ id: s.id, name: s.name })}
          >
            {index > 0 && (
              <div
                className={`absolute top-5 -left-1/2 w-full h-[2px] ${
                  prevCompleted ? "bg-green-500" : "bg-gray-300"
                }`}
              />
            )}
            <div
              className={`flex items-center justify-center w-8 h-8 rounded-full border-2 transition-all duration-300 z-10 ${circleClasses}`}
            >
              {status === "Completed" ? (
                <Check className="w-4 h-4" />
              ) : status === "In Progress" ? (
                <span className="text-xs font-semibold">{index + 1}</span>
              ) : (
                <Lock className="w-4 h-4" />
              )}
            </div>
            <span
              className={`text-xs mt-2 font-medium text-center ${
                status === "Completed"
                  ? "text-green-600"
                  : status === "In Progress"
                  ? "text-yellow-700"
                  : status === "Closed"
                  ? "text-red-600"
                  : "text-gray-400"
              }`}
            >
              {s.name}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default function Projects({ currentUser }: ProjectsProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<any>(null);
  const [projects, setProjects] = useState<any[]>([]);
  const [selectedProject, setSelectedProject] = useState<any>(null);
  const [isDateModalOpen, setIsDateModalOpen] = useState(false);
  const [expandedProject, setExpandedProject] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState(false);

  // Milestone modal state
  const [isMilestoneModalOpen, setIsMilestoneModalOpen] = useState(false);
  const [selectedStage, setSelectedStage] = useState<string>("");
  const [milestones, setMilestones] = useState<{ name: string; hours: number; status?: string }[]>([]);
  const [loadingMilestones, setLoadingMilestones] = useState(false);

  // Delete confirmation
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);


  // Filters (aligned to the UI you pasted)
  const [filters, setFilters] = useState({
    projectName: "",
    clientName: "",
    stageName: "",
    startDate: "",
    actualEndDate: "",
    status: "",
  });
  const [showFilters, setShowFilters] = useState(true);

  // Stages for tracker UI
  const stages = [
    "Lead & Initial Call",
    "Proposal",
    "NDA",
    "Assessment",
    "POC / Pilot",
    "Project Implementation",
    "Sign-Off",
    "PO Raise",
  ];

  // Load projects from backend
  const loadProjects = async () => {
    try {
      const res = await axios.get(`${API_BASE}/projects/`);
      setProjects(res.data || []);
    } catch (err) {
      console.error("Error loading projects", err);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const handleFilterChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const clearFilters = () => {
    setFilters({
      projectName: "",
      clientName: "",
      stageName: "",
      startDate: "",
      actualEndDate: "",
      status: "",
    });
  };

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      const name = (p.name || "").toLowerCase();
      const clientName = (p.clientName || p.teamName || "").toLowerCase(); // UI uses teamName in table; keep compatibility
      const stage = (p.stage || "").toLowerCase();
      const startDate = p.startDate || "";
      const actualEndDate = p.actualEndDate || "";
      const status = p.status || "";

      return (
        (!filters.projectName || name.includes(filters.projectName.toLowerCase())) &&
        (!filters.clientName || clientName.includes(filters.clientName.toLowerCase())) &&
        (!filters.stageName || stage.includes(filters.stageName.toLowerCase())) &&
        (!filters.startDate || startDate === filters.startDate) &&
        (!filters.actualEndDate || actualEndDate === filters.actualEndDate) &&
        (!filters.status || status === filters.status)
      );
    });
  }, [projects, filters]);

  const toggleExpand = (projectId: string) => {
    setExpandedProject(expandedProject === projectId ? null : projectId);
  };

  const loadStageMilestones = async (stageIdOrName: string, projectId?: string | null) => {
  setLoadingMilestones(true);
  try {
    // Primary: fetch stage tasks/milestones (adjust endpoint if needed)
    // If your existing handleStageClick used /projects/:id/milestones?stage=..., you can call the same.
    // Here I try both common patterns; keep the one that matches your backend.

    // Option A: tasks by stage id
    let tasksRes;
    try {
      tasksRes = await axios.get(`${API_BASE}/tasks/by-stage/${stageIdOrName}`);
    } catch {
      // fallback to project-level milestones endpoint
      tasksRes = await axios.get(`${API_BASE}/projects/${projectId}/milestones`, { params: { stage: stageIdOrName } });
    }

    const tasks = Array.isArray(tasksRes.data) ? tasksRes.data : tasksRes.data?.tasks ?? [];

    const normalized = tasks.map((t: any) => ({
      name: t.title ?? t.name ?? t.label ?? t.taskName ?? "Untitled",
      hours: t.estimatedHours ?? t.estimated_hours ?? t.hours ?? 0,
      status: (t.status ?? "").toLowerCase().includes("complete") ? "completed" : (t.status ?? "not-started"),
      raw: t,
    }));

    setMilestones(normalized);

    // Optional: fetch stage progress so the step shows percent; endpoint is optional
    try {
      const pRes = await axios.get(`${API_BASE}/workflow/progress/stage/${stageIdOrName}`);
      const pct = pRes.data?.percentage ?? pRes.data?.percent ?? null;
      if (pct !== null && projectId) {
        // update local project progress row so UI reflects current percent
        setProjects((prev) => prev.map((p) => (p.id === projectId ? { ...p, progress: Math.round(Number(pct)) } : p)));
      }
    } catch {
      // ignore if stage-progress endpoint missing
    }
  } catch (err) {
    console.error("loadStageMilestones error", err);
    setMilestones([]);
  } finally {
    setLoadingMilestones(false);
  }
};


// Replace handleStageClick with this (keep its declaration line as you have)
const handleStageClick = async (stage: any, project: any) => {
  // stage may be an object { id, name } from StageListInline; if caller passed a string,
  // try to handle that too by treating it as name.
  const stageId = typeof stage === "string" ? stage : stage?.id;
  const stageName = typeof stage === "string" ? stage : stage?.name;

  if (!stageId) {
    // fallback: if only name available, call your old endpoint
    setSelectedStage(stageName ?? "");
    setSelectedProject(project);
    setLoadingMilestones(true);
    try {
      const res = await axios.get(`${API_BASE}/projects/${project.id}/milestones`, { params: { stage: stageName } });
      const list = res.data || [];
      const normalized = list.map((m: any) => ({ name: m.name, hours: m.hours, status: m.status || "completed" }));
      setMilestones(normalized);
    } catch (err) {
      console.error("Error loading milestones by name", err);
      setMilestones([]);
    } finally {
      setLoadingMilestones(false);
      setIsMilestoneModalOpen(true);
    }
    return;
  }

  // Preferred flow: we have stageId
  setSelectedStage(stageName ?? stageId);
  setSelectedProject(project);
  await loadStageMilestones(stageId, project?.id);
  setIsMilestoneModalOpen(true);
};



const renderStageTracker = (project: any, activeStage = 1) => {
  // StageList will fetch stages for this project and render the same-looking stepper,
  // calling onStageClick with the real stage.id
  return (
    <div className="bg-slate-50 rounded-lg p-6">
      <StageListInline 
        projectId={project.id} 
        onStageClick={(stage) => handleStageClick(stage, project)} 
      />
    </div>
  );
};


  const handleEdit = (project: any) => {
    setEditingProject(project);
    setViewMode(false);
    setIsModalOpen(true);
  };

  const handleView = (project: any) => {
    setEditingProject(project);
    setViewMode(true);
    setIsModalOpen(true);
  };

  const handleNew = () => {
    setEditingProject(null);
    setViewMode(false);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingProject(null);
    setViewMode(false);
  };

  // Modal save callback: refresh from backend
  const handleSave = async () => {
    await loadProjects();
    handleCloseModal();
  };

  const openDateModal = (project: any) => {
    setSelectedProject(project);
    setIsDateModalOpen(true);
  };

  const closeDateModal = () => {
    setIsDateModalOpen(false);
    setSelectedProject(null);
  };

  const confirmDelete = (id: string) => {
    setConfirmDeleteId(id);
  };

  const cancelDelete = () => {
    setConfirmDeleteId(null);
  };

  const handleDelete = async () => {
    if (!confirmDeleteId) return;
    setDeleting(true);
    try {
      await axios.delete(`${API_BASE}/projects/${confirmDeleteId}`);
      await loadProjects();
      setConfirmDeleteId(null);
    } catch (err) {
      console.error("Error deleting project:", err);
      alert("Failed to delete project");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 relative pb-20 md:pb-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Projects</h1>
          <p className="text-slate-600 mt-1 text-sm">
            Manage and track all projects in your portfolio
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowFilters((prev) => !prev)}
            className="flex items-center gap-2 px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100 transition-all"
          >
            <Filter className="w-4 h-4" />
            {showFilters ? "Hide Filters" : "Show Filters"}
          </button>

          <button
            onClick={handleNew}
            className="hidden sm:flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 transition-all shadow-md hover:shadow-lg font-semibold"
          >
            <Plus className="w-5 h-5" />
            New Project
          </button>
        </div>
      </div>

      {/* Filter Section (animated visibility) */}
      <div
        className={`transition-all duration-500 ease-in-out overflow-hidden ${
          showFilters ? "max-h-[500px] opacity-100 mt-2" : "max-h-0 opacity-0"
        }`}
      >
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6">
          <div className="grid grid-cols-1 md:grid-cols-6 gap-4 items-end">
            <div className="flex flex-col">
              <label className="text-xs font-semibold text-slate-600 mb-1">
                Project Name
              </label>
              <input
                type="text"
                name="projectName"
                placeholder="Search project..."
                value={filters.projectName}
                onChange={handleFilterChange}
                className="px-3 py-2 w-full rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex flex-col">
              <label className="text-xs font-semibold text-slate-600 mb-1">
                client Name
              </label>
              <input
                type="text"
                name="clientName"
                placeholder="Search client..."
                value={filters.clientName}
                onChange={handleFilterChange}
                className="px-3 py-2 w-full rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex flex-col">
              <label className="text-xs font-semibold text-slate-600 mb-1">
                Stage Name
              </label>
              <input
                type="text"
                name="stageName"
                placeholder="Search stage..."
                value={filters.stageName}
                onChange={handleFilterChange}
                className="px-3 py-2 w-full rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex flex-col">
              <label className="text-xs font-semibold text-slate-600 mb-1">
                Start Date
              </label>
              <div className="relative flex items-center">
                <Calendar className="absolute left-3 w-4 h-4 text-slate-400" />
                <input
                  type="date"
                  name="startDate"
                  value={filters.startDate}
                  onChange={handleFilterChange}
                  className="pl-9 pr-3 py-2 w-full rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex flex-col">
              <label className="text-xs font-semibold text-slate-600 mb-1">
                Actual End Date
              </label>
              <div className="relative flex items-center">
                <Calendar className="absolute left-3 w-4 h-4 text-slate-400" />
                <input
                  type="date"
                  name="actualEndDate"
                  value={filters.actualEndDate}
                  onChange={handleFilterChange}
                  className="pl-9 pr-3 py-2 w-full rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex flex-col">
              <label className="text-xs font-semibold text-slate-600 mb-1">
                Status
              </label>
              <select
                name="status"
                value={filters.status}
                onChange={handleFilterChange}
                className="px-3 py-2 w-full rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All</option>
                <option value="Not Started">Not Started</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="On Hold">On Hold</option>
                <option value="Closed">Closed</option>
              </select>
            </div>

            <div className="flex justify-end md:col-span-6">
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
                "Project Name",
                "Client Name",
                "Manager",
                "Project Mode",
                "Project Type",
                "Hrs",           // ← comma here!
                "Stage",
                "Dates",
                "Actions",
              ].map((col) => (
                <th
                  key={col}
                  className={`px-6 py-3 text-xs font-semibold text-slate-700 uppercase tracking-wider ${
                    ["Dates", "Actions", "Stage", "Hrs"].includes(col) ? "text-center" : "text-left"
                  }`}
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredProjects.map((project, idx) => (
                <React.Fragment key={project.id}>
                  <tr
                    className={`hover:bg-slate-50 transition-all duration-200 ${
                      idx % 2 === 0 ? "bg-white" : "bg-slate-50/30"
                    }`}
                  >
                    <td className="px-6 py-3 font-semibold text-slate-900">
                      {project.name}
                    </td>
                    <td className="px-6 py-3 text-slate-600">
                      {project.clientName || project.teamName}
                    </td>
                    <td className="px-6 py-3 text-slate-600 flex items-center gap-2">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      {project.manager}
                    </td>
                    <td className="px-6 py-3 text-slate-600">
                      {project.projectMode || "Fixed Price"}
                    </td>
                    <td className="px-6 py-3 text-slate-600">
                      {project.projectType || "Web Development"}
                    </td>

                    {/* ← NEW HRS COLUMN */}
                    <td className="px-6 py-3 text-center text-sm font-medium">
                      <span className={`font-semibold ${project.actualHours > (project.estimatedHours || 0) ? "text-red-600" : "text-slate-900"}`}>
                        {project.actualHours != null ? Number(project.actualHours).toFixed(1).replace(".0", "") : "0"}
                      </span>
                      <span className="text-slate-400 mx-1">/</span>
                      <span className="text-slate-600">
                        {project.estimatedHours ? Number(project.estimatedHours).toFixed(1).replace(".0", "") : "—"}
                      </span>
                    </td>

                    <td className="px-6 py-3 text-center">
                      <button
                        onClick={() => toggleExpand(project.id)}
                        className="p-2 rounded-full hover:bg-slate-100 transition"
                      >
                        <Flag
                          className={`w-5 h-5 ${
                            expandedProject === project.id ? "text-blue-600" : "text-slate-500"
                          }`}
                        />
                      </button>
                    </td>

                    <td className="px-6 py-3 text-center">
                      <button
                        onClick={() => openDateModal(project)}
                        className="p-2 rounded-full hover:bg-slate-100 transition"
                      >
                        <Calendar className="w-5 h-5 text-slate-700 mx-auto" />
                      </button>
                    </td>

                    <td className="px-6 py-3 text-center">
                      <div className="flex justify-center gap-3">
                        <button
                          onClick={() => handleEdit(project)}
                          className="text-blue-600 hover:bg-blue-50 p-2 rounded-full transition"
                        >
                          <Edit className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => handleView(project)}
                          className="text-purple-600 hover:bg-purple-50 p-2 rounded-full transition"
                        >
                          <ClipboardCheck className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => confirmDelete(project.id)}
                          className="text-red-600 hover:bg-red-50 p-2 rounded-full transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>

                  <AnimatePresence>
                    {expandedProject === project.id && (
                      <motion.tr
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.4, ease: "easeInOut" }}
                      >
                        <td colSpan={9} className="p-0">
                          {renderStageTracker(project, project.activeStage || 1)}
                        </td>
                      </motion.tr>
                    )}
                  </AnimatePresence>
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Project Modal */}
      <ProjectModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        project={editingProject}
        isViewMode={viewMode}
        forceStep5={viewMode}
        onSave={handleSave}
        // If you want full-page refresh after save:
        // doFullReload={true}
      />

      {/* Date Modal */}
      {isDateModalOpen && selectedProject && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white w-full max-w-sm rounded-xl shadow-xl p-6 relative">
            <button
              onClick={closeDateModal}
              className="absolute top-3 right-3 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-lg font-semibold text-slate-900 mb-4">
              Project Dates
            </h2>
            <div className="space-y-3 text-sm text-slate-700">
              <div className="flex justify-between border-b pb-2">
                <span className="font-medium">Start Date:</span>
                <span>{selectedProject.startDate || "Not Set"}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-medium">Actual End Date:</span>
                <span>{selectedProject.actualEndDate || selectedProject.endDate || "Not Set"}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Milestones Modal */}
      <AnimatePresence>
        {isMilestoneModalOpen && (
          <motion.div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center items-center z-50 p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl p-8 relative border border-slate-200"
            >
              <button
                onClick={() => setIsMilestoneModalOpen(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 transition"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Header */}
              <div className="flex items-center gap-3 mb-6">
                <div className="bg-blue-100 text-blue-600 p-2 rounded-xl">
                  <CheckCircle className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">
                    Milestones — {selectedStage}
                  </h2>
                  <p className="text-sm text-slate-500">
                    Review milestones for{" "}
                    <span className="font-medium text-slate-700">
                      {selectedProject?.name}
                    </span>
                  </p>
                </div>
              </div>

              {/* Milestone List */}
              <div className="space-y-4 max-h-[55vh] overflow-y-auto pr-1">
                {loadingMilestones ? (
                  <div className="text-sm text-slate-500">Loading milestones…</div>
                ) : milestones.length === 0 ? (
                  <div className="text-sm text-slate-500">No milestones found for this stage.</div>
                ) : (
                  milestones.map((m, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between bg-gradient-to-r from-slate-50 to-white border border-slate-200 rounded-xl p-4 hover:shadow-sm transition"
                    >
                      <div className="flex items-center gap-3">
                        <div className="bg-blue-50 text-blue-600 p-2 rounded-lg">
                          <ClipboardCheck className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="font-medium text-slate-800">{m.name}</p>
                          <p className="text-xs text-slate-500">
                            Estimated Hours:{" "}
                            <span className="font-semibold text-slate-700">{m.hours}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 text-green-600 text-sm font-medium">
                        <CheckCircle className="w-4 h-4" />
                        {m.status === "completed" ? "Completed" : m.status}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Footer */}
              <div className="flex justify-end mt-6">
                <button
                  onClick={() => setIsMilestoneModalOpen(false)}
                  className="px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 shadow-sm hover:shadow-md transition-all"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      {confirmDeleteId && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white w-full max-w-sm rounded-xl shadow-xl p-6 relative">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">
              Confirm Delete
            </h3>
            <p className="text-sm text-slate-600 mb-6">
              Are you sure you want to delete this project? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={cancelDelete}
                className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}