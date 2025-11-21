// src/pages/WorkflowAndClosure.tsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { Search, ChevronLeft, Plus } from "lucide-react";

import StageAccordion from "../components/StageAccordion";
import MilestoneModal, { Milestone as MilestoneFromModal } from "../components/MilestoneModal";
import StageModal from "../components/StageModal";
import DeleteConfirmationModal from "../components/DeleteConfirmationModal";
import ProjectCard from "../components/ProjectCard";
import { groupMilestonesByStage } from "../utils/milestoneUtils";

/* runtime-safe API base */
const API_BASE =
  (typeof process !== "undefined" && (process.env as any)?.REACT_APP_API_BASE) ||
  (typeof (import.meta as any) !== "undefined" && (import.meta as any).env?.VITE_API_BASE) ||
  (typeof process !== "undefined" && (process.env as any)?.NEXT_PUBLIC_API_BASE) ||
  ((typeof window !== "undefined" && (window as any).__API_BASE__) as string) ||
  "http://127.0.0.1:8000";

/* Types */
type Project = {
  id: string;
  name: string;
  manager?: string;
  progress?: number; // 0-100
  status?: string;
};

type Stage = {
  id: string;
  projectId?: string;
  blockKey?: string | null;
  name?: string;
  startDate?: string | null;
  endDate?: string | null;
  owner?: string | null;
  status?: string | null;
  notes?: string | null;
  remarks?: string | null;
  progress?: number; // 0-100
};

/* Normalize raw task -> UI milestone */
const normalizeTaskToMilestone = (t: any, stageIdFallback?: string, projectIdFallback?: string) => {
  const id = t.id ?? t.task_id ?? t._id ?? `temp-${Date.now()}`;
  const title = (t.title ?? t.name ?? t.title_text ?? "").toString().trim() || null;
  const name = (t.name ?? t.title ?? "").toString().trim() || null;
  const rawStatus = (t.status ?? t.state ?? "").toString().trim();
  const status =
    /completed/i.test(rawStatus) ? "completed" : /in[_\-\s]?progress/i.test(rawStatus) ? "in-progress" : "not-started";
  const estimatedHours = t.estimatedHours ?? t.estimated_hours ?? t.hours ?? 0;
  const description = t.description ?? t.comments ?? "";
  const stageId = t.stageId ?? t.stage_id ?? stageIdFallback ?? null;
  const projectId = t.projectId ?? t.project_id ?? projectIdFallback ?? null;
  

  return {
    id,
    title,
    name,
    label: title || name || "Untitled Milestone",
    estimatedHours,
    description,
    status,
    stageId,
    projectId,
    raw: t,
  };
};

const readProjectIdFromQuery = () => {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get("projectId");
  } catch {
    return null;
  }
};

const setProjectIdInQuery = (projectId: string | null, replace = false) => {
  try {
    const params = new URLSearchParams(window.location.search);
    if (projectId) params.set("projectId", projectId);
    else params.delete("projectId");
    const newSearch = params.toString();
    const newUrl = window.location.pathname + (newSearch ? `?${newSearch}` : "");
    if (replace) window.history.replaceState({}, "", newUrl);
    else window.history.pushState({}, "", newUrl);
  } catch {
    // ignore
  }
};

const meanPercent = (arr: number[]) => {
  if (!arr || arr.length === 0) return 0;
  const sum = arr.reduce((a, b) => a + b, 0);
  return Math.round(sum / arr.length);
};

const WorkflowAndClosure: React.FC = () => {
  // Projects + selection
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  // Project detail
  const [projectStages, setProjectStages] = useState<Stage[]>([]);
  const [tasksByStage, setTasksByStage] = useState<Record<string, any[]>>({});
  const [progressByStage, setProgressByStage] = useState<Record<string, number>>({});
  const [workflowProgress, setWorkflowProgress] = useState<number>(0);

  // Modals & editing state
  const [addModalStageId, setAddModalStageId] = useState<string | null>(null);
  const [milestoneModalMode, setMilestoneModalMode] = useState<"add" | "edit">("add");
  const [editingMilestone, setEditingMilestone] = useState<MilestoneFromModal | null>(null);

  const [isStageModalOpen, setIsStageModalOpen] = useState(false);
  const [stageModalMode, setStageModalMode] = useState<"add" | "edit">("add");
  const [editingStage, setEditingStage] = useState<Stage | null>(null);

  const [deleteModalType, setDeleteModalType] = useState<"milestone" | "stage">("milestone");
  const [deletingItem, setDeletingItem] = useState<any | null>(null);

  const [loadingProjects, setLoadingProjects] = useState(false);
  const [loadingProjectDetail, setLoadingProjectDetail] = useState(false);
  const [userRole, setUserRole] = useState("");
  const [currentUserName, setCurrentUserName] = useState("");

  // refs / guards
  const currentDetailAbortRef = useRef<AbortController | null>(null);
  const detailLoadingForRef = useRef<string | null>(null);
  const workflowEventTimer = useRef<number | null>(null);

  // init selectedProjectId from URL query on first load
  useEffect(() => {
    const pid = readProjectIdFromQuery();
    if (pid) setSelectedProjectId(pid);
  }, []);

  // -------------------------
  // Load Projects (mount or explicit refresh)
  // -------------------------
  const loadProjects = useCallback(async () => {
    if (loadingProjects) return;
    setLoadingProjects(true);
    try {
      const res = await axios.get(`${API_BASE}/projects/`);
      const list = Array.isArray(res.data) ? res.data : res.data?.projects ?? [];
      const normalized: Project[] = list.map((p: any) => ({
        id: p.id,
        name: p.name,
        manager: p.manager ?? "Unassigned",
        progress: typeof p.progress === "number" ? Math.round(p.progress) : 0,
        status: (p.status || "Not Started").replace(/\s+/g, "_").toLowerCase(),
      }));
      setProjects(normalized);
    } catch (err) {
      console.error("Failed to load projects", err);
    } finally {
      setLoadingProjects(false);
    }
  }, [loadingProjects]);

  // -------------------------
  // Load single project detail
  // - guarded, abortable, DOES NOT call loadProjects to avoid loops
  // - updates project's progress in-place and recomputes header workflowProgress
  // -------------------------
  const loadProjectDetail = useCallback(
    async (projectId: string | null) => {
      if (!projectId) {
        setProjectStages([]);
        setTasksByStage({});
        setProgressByStage({});
        setWorkflowProgress(0);
        return;
      }

      if (loadingProjectDetail && detailLoadingForRef.current === projectId) return;

      // abort previous detail load
      if (currentDetailAbortRef.current) {
        currentDetailAbortRef.current.abort();
        currentDetailAbortRef.current = null;
      }

      const abort = new AbortController();
      currentDetailAbortRef.current = abort;
      detailLoadingForRef.current = projectId;

      setLoadingProjectDetail(true);
      try {
        // 1) fetch stages
        const sRes = await axios.get(`${API_BASE}/stages/by-project/${projectId}`, { signal: abort.signal });
        const stages: Stage[] = Array.isArray(sRes.data) ? sRes.data : sRes.data?.stages ?? [];
        setProjectStages(stages);

        // 2) parallel fetch tasks & stage progress per stage
        const stagePromises = stages.map((st) =>
          Promise.allSettled([
            // Keep fetching tasks if you still use the old Task model for display
            axios.get(`${API_BASE}/tasks/by-stage/${st.id}`, { signal: abort.signal }),

            // THIS IS THE FIX → use the new workflow progress endpoint
            axios.get(`${API_BASE}/workflow/progress/stage/${st.id}`, { signal: abort.signal }),
          ]).then(([tRes, pRes]) => {
            const tasks = tRes.status === "fulfilled" ? tRes.value?.data ?? [] : [];

            // New endpoint returns { percentage: 78, tasksTotal: 5, tasksCompleted: 4, ... }
            const workflowProgress = pRes.status === "fulfilled" 
              ? pRes.value?.data?.percentage ?? 0 
              : 0;

            const progress = typeof workflowProgress === "number" ? Math.round(workflowProgress) : 0;

            return { stageId: st.id, tasks, progress };
          })
        );

        const settled = await Promise.all(stagePromises);
        const tasksMap: Record<string, any[]> = {};
        const progressMap: Record<string, number> = {};
        for (const r of settled) {
          tasksMap[r.stageId] = (r.tasks || []).map((t: any) => normalizeTaskToMilestone(t, r.stageId, projectId));
          progressMap[r.stageId] = typeof r.progress === "number" ? r.progress : 0;
        }

        setTasksByStage(tasksMap);
        setProgressByStage(progressMap);

        // 3) try backend project percent; fallback to mean of stage progress
        let projectPercent: number | null = null;
        try {
          const wfRes = await axios.get(`${API_BASE}/workflow/progress/project/${projectId}`, { signal: abort.signal });
          projectPercent = wfRes.data?.percentage ?? wfRes.data?.percent ?? null;
          if (typeof projectPercent === "number") projectPercent = Math.round(projectPercent);
        } catch {
          projectPercent = null;
        }
        if (projectPercent === null) {
          const vals = Object.values(progressMap).map((v) => (typeof v === "number" ? v : 0));
          projectPercent = vals.length ? meanPercent(vals) : 0;
        }

        // 4) update project progress in local projects[] (no call to loadProjects)
        setProjects((prev) => {
          const next = prev.map((p) => (p.id === projectId ? { ...p, progress: projectPercent as number } : p));
          return next;
        });

        // 5) recompute header mean using up-to-date snapshot
        setWorkflowProgress((prev) => {
          const snapshot = projects.map((p) => (p.id === projectId ? { ...p, progress: projectPercent as number } : p));
          if (!snapshot.some((p) => p.id === projectId)) snapshot.push({ id: projectId, name: "", progress: projectPercent as number });
          const arr = snapshot.map((p) => (typeof p.progress === "number" ? p.progress : 0));
          return meanPercent(arr);
        });
      } catch (err: any) {
        if (axios.isCancel?.(err)) {
          console.debug("loadProjectDetail aborted for", projectId);
        } else {
          console.error("Failed to load project detail", err);
          setProjectStages([]);
          setTasksByStage({});
          setProgressByStage({});
          setWorkflowProgress(0);
        }
      } finally {
        detailLoadingForRef.current = null;
        currentDetailAbortRef.current = null;
        setLoadingProjectDetail(false);
      }
    },
    // intentionally not including `projects` to avoid re-creating callback too often
    []
  );

  // initial load of projects
  useEffect(() => {
    void loadProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // recompute workflow header whenever projects array changes
  useEffect(() => {
    const vals = projects.map((p) => (typeof p.progress === "number" ? p.progress : 0));
    setWorkflowProgress(meanPercent(vals));
  }, [projects]);

  // when selectedProjectId changes, load detail
  useEffect(() => {
    if (selectedProjectId) {
      setProjectIdInQuery(selectedProjectId, true);
      void loadProjectDetail(selectedProjectId);
    } else {
      setProjectIdInQuery(null, true);
      setProjectStages([]);
      setTasksByStage({});
      setProgressByStage({});
      setWorkflowProgress(0);
    }
  }, [selectedProjectId, loadProjectDetail]);

  // popstate -> sync selectedProjectId
  useEffect(() => {
    const onPopState = () => {
      const pid = readProjectIdFromQuery();
      setSelectedProjectId(pid);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // debounced listener for workflow:updated
  useEffect(() => {
    const handler = (e: any) => {
      const pid = e?.detail?.projectId || selectedProjectId;
      if (!pid) return;
      if (workflowEventTimer.current) {
        window.clearTimeout(workflowEventTimer.current);
        workflowEventTimer.current = null;
      }
      workflowEventTimer.current = window.setTimeout(() => {
        if (e?.detail?.stages && Array.isArray(e.detail.stages)) {
          setProjectStages(e.detail.stages);
        }
        void loadProjectDetail(pid);
      }, 120);
    };
    window.addEventListener("workflow:updated", handler);
    return () => {
      if (workflowEventTimer.current) window.clearTimeout(workflowEventTimer.current);
      window.removeEventListener("workflow:updated", handler);
    };
  }, [selectedProjectId, loadProjectDetail]);

  // Get user role and name from localStorage
  useEffect(() => {
    const userData = JSON.parse(localStorage.getItem("userData") || "{}");
    const roleName = (userData.RoleName || userData.role || "").toLowerCase();
    const userName = (userData.name || userData.Name || userData.username || "").toLowerCase();
    
    setUserRole(roleName);
    setCurrentUserName(userName);
  }, []);

  // Derived lists
  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      // Name search filter
      const nameMatch = p.name.toLowerCase().includes(query.toLowerCase());
      
      // Role-based filter
      const isManager = userRole === "manager";
      const isAdmin = userRole === "admin";
      
      // If Manager → only show their projects
      if (isManager && !isAdmin) {
        const projectManager = (p.manager || "").toLowerCase();
        const managerMatch = projectManager.includes(currentUserName);
        return nameMatch && managerMatch;
      }
      
      // Admin or other roles → show all
      return nameMatch;
    });
  }, [projects, query, userRole, currentUserName]);
  const currentProject = useMemo(() => projects.find((p) => p.id === selectedProjectId) || null, [projects, selectedProjectId]);

  // Group milestones for StageAccordion
  const milestoneMap = useMemo(() => groupMilestonesByStage(Object.values(tasksByStage).flat()), [tasksByStage]);

  // --- Modal open helpers ---
  const openAddMilestoneModal = (stageId: string) => {
    setMilestoneModalMode("add");
    setEditingMilestone(null);
    setAddModalStageId(stageId);
  };

  const openEditMilestoneModal = (m: any) => {
    setMilestoneModalMode("edit");
    setEditingMilestone(m);
    setAddModalStageId(m.stageId ?? null);
  };

  // --- onMilestoneSaved: refresh project detail and optionally projects list
  const onMilestoneSaved = useCallback(
    async (createdOrUpdated?: any) => {
      if (!selectedProjectId) return;
      if (createdOrUpdated && createdOrUpdated.id) {
        // optimistic insert
        const stageId = createdOrUpdated.stageId ?? createdOrUpdated.stage_id ?? addModalStageId ?? null;
        const normalized = normalizeTaskToMilestone(createdOrUpdated, stageId ?? undefined, selectedProjectId ?? undefined);
        if (stageId) {
          setTasksByStage((prev) => {
            const next = { ...prev };
            const arr = Array.isArray(next[stageId]) ? [...next[stageId]] : [];
            const filtered = arr.filter((x) => String(x.id) !== String(normalized.id));
            filtered.unshift(normalized);
            next[stageId] = filtered;
            return next;
          });
        }
      }
      // canonical refresh (updates stage/project progress)
      await loadProjectDetail(selectedProjectId);
      // update projects list (only if backend list holds project progress)
      await loadProjects();
      setAddModalStageId(null);
      setEditingMilestone(null);
    },
    [addModalStageId, loadProjectDetail, loadProjects, selectedProjectId]
  );

  const computeNewStageStatus = (lastStatus?: string | null) => {
  if (!lastStatus) return "in-progress";

  const normalized = lastStatus.toLowerCase();

  if (normalized === "closed" || normalized === "completed") return "in-progress";
  if (normalized === "in-progress") return "disabled";

  return "disabled";
};

 // --- Stage CRUD handlers ---
const handleAddStage = useCallback(
  async (data: { name: string; startDate?: string; endDate?: string; owner?: string; status?: string }) => {
    if (!selectedProjectId) return;
    try {
      // Fetch existing stages to determine max order
      const stagesResponse = await axios.get(`${API_BASE}/stages/by-project/${selectedProjectId}`);
      const stages = stagesResponse.data;
      const maxOrder = stages.reduce((max, stage) => Math.max(max, stage.order ?? 0), 0);
      
      const body = {
        projectId: selectedProjectId,
        blockKey: "custom",
        name: data.name,
        status: data.status,
        startDate: data.startDate || null,
        endDate: data.endDate || null,
        owner: data.owner || null,
        order: maxOrder + 1 // Append at the end
      };
      
      await axios.post(`${API_BASE}/stages/`, body);
      
      // Refresh the stage list
      await loadProjectDetail(selectedProjectId);
    } catch (err) {
      console.error("Failed to add stage", err);
      alert("Could not add stage. Try again.");
    } finally {
      setIsStageModalOpen(false);
    }
  },
  [selectedProjectId, loadProjectDetail]
);


const isAddStageDisabled = useMemo(() => {
  return projectStages.some(stage => {
    const status = (stage.status || "").toLowerCase();
    return status === "closed" || status === "done" || status === "closedone";
  });
}, [projectStages]);


const handleEditStage = useCallback(
  async (data: { 
    id: string; 
    name: string; 
    startDate?: string; 
    endDate?: string; 
    owner?: string; 
    remarks?: string | null;
    status?: string;
  }) => {
    if (!selectedProjectId) return;
    try {
      const body: any = {
        name: data.name,
        startDate: data.startDate ?? null,
        endDate: data.endDate ?? null,
        owner: data.owner ?? null,
        remarks: data.remarks ?? null,
        status: data.status,
      };

      // THIS IS THE FIX — Optimistic UI Update
      setProjectStages((prev) =>
        prev.map((s) =>
          s.id === data.id
            ? { ...s, ...body, status: data.status } // ← update status immediately
            : s
        )
      );

      await axios.put(`${API_BASE}/stages/${data.id}`, body);
      await loadProjectDetail(selectedProjectId); // refresh progress & tasks
    } catch (err) {
      console.error("Failed to update stage", err);
      alert("Could not update stage. Try again.");
      // optional: revert optimistic update on error
    } finally {
      setIsStageModalOpen(false);
      setEditingStage(null);
    }
  },
  [selectedProjectId, loadProjectDetail]
);

const handleAddStageClick = () => {
  const lastStage = projectStages[projectStages.length - 1];
  const defaultStatus = computeNewStageStatus(lastStage?.status);

  setStageModalMode("add");
  setEditingStage({
    id: "new", // or any placeholder ID
    status: defaultStatus,
    name: "",
    owner: "",
    remarks: "",
    startDate: null,
    endDate: null,
  });
  setIsStageModalOpen(true);
};

  // --- Delete milestone / stage (parent-managed confirmation) ---
  const handleDeleteMilestone = (m: any) => {
    setDeleteModalType("milestone");
    setDeletingItem(m);
  };

  const confirmDeleteMilestone = useCallback(async () => {
    if (!deletingItem || deleteModalType !== "milestone" || !selectedProjectId) return;
    try {
      const t = deletingItem as any;
      await axios.delete(`${API_BASE}/tasks/${t.id}`);
      await loadProjectDetail(selectedProjectId);
    } catch (err) {
      console.error("Failed to delete task", err);
      alert("Could not delete task. Try again.");
    } finally {
      setDeletingItem(null);
    }
  }, [deletingItem, deleteModalType, selectedProjectId, loadProjectDetail]);

  const handleDeleteStage = (stageId: string) => {
    const st = projectStages.find((s) => s.id === stageId);
    if (!st) return;
    setDeleteModalType("stage");
    setDeletingItem(st);
  };

  const confirmDeleteStage = useCallback(async () => {
    if (!deletingItem || deleteModalType !== "stage" || !selectedProjectId) return;
    try {
      const st = deletingItem as Stage;
      await axios.delete(`${API_BASE}/stages/${st.id}`);
      await loadProjectDetail(selectedProjectId);
    } catch (err) {
      console.error("Failed to delete stage", err);
      alert("Could not delete stage. Try again.");
    } finally {
      setDeletingItem(null);
    }
  }, [deletingItem, deleteModalType, selectedProjectId, loadProjectDetail]);

  const confirmDelete = useCallback(() => {
    if (deleteModalType === "milestone") void confirmDeleteMilestone();
    else void confirmDeleteStage();
  }, [deleteModalType, confirmDeleteMilestone, confirmDeleteStage]);

  // Stage preview helper
  const openStagePreview = useCallback(async (stageId: string) => {
    try {
      const [tRes, pRes] = await Promise.allSettled([
        axios.get(`${API_BASE}/tasks/by-stage/${stageId}`),
        axios.get(`${API_BASE}/stages/${stageId}/progress`),
      ]);
      return {
        tasks: tRes.status === "fulfilled" ? tRes.value.data : [],
        progress: pRes.status === "fulfilled" ? pRes.value.data : {},
      };
    } catch (err) {
      console.error("Failed to open stage preview", err);
      return null;
    }
  }, []);

  // When user selects a project card: set selectedProjectId and push query param
  const handleSelectProject = useCallback((projectId: string) => {
    setSelectedProjectId(projectId);
    setProjectIdInQuery(projectId, false);
  }, []);

  // When user clicks Back to Projects
  const handleBackToProjects = useCallback(() => {
    setSelectedProjectId(null);
    setProjectIdInQuery(null, false);
    // THIS LINE FIXES THE BUG
    loadProjects(); // Refresh project list so progress doesn't reset to 0
  }, [loadProjects]);

  // Expose a refresh function (used by MilestoneTable onRefetch)
  const refreshCurrentProject = useCallback(
    async (projectId?: string | null) => {
      const pid = projectId ?? selectedProjectId;
      if (!pid) return;
      await loadProjectDetail(pid);
      await loadProjects();
    },
    [selectedProjectId, loadProjectDetail, loadProjects]
  );

  // Render UI
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header: show only when NOT viewing a project detail */}
        {!selectedProjectId && (
          <div className="relative overflow-hidden bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-600 rounded-xl p-6 text-white shadow-lg">
            <div className="absolute top-0 right-0 w-48 h-48 bg-blue-700/20 rounded-full blur-2xl -translate-y-1/3 translate-x-1/3" />
            <div className="relative z-10 flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold">Workflow & Closure</h1>
                <p className="text-blue-100 text-sm mt-1">Track milestones, manage stages, and streamline project approvals</p>
              </div>
              <div className="hidden md:flex items-center gap-6">
                <div className="bg-white/10 px-4 py-2 rounded-lg text-sm text-white">Projects: {projects.length}</div>
              </div>
            </div>
          </div>
        )}

        <AnimatePresence mode="wait">
          {!selectedProjectId ? (
            <motion.div
              key="grid"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="space-y-6"
            >
              <div className="flex items-center gap-4">
                <div className="relative flex-1">
                  <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search projects..."
                    className="w-full pl-12 pr-4 py-3 rounded-xl border border-slate-200 bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredProjects.map((project) => (
                  <ProjectCard key={project.id} project={project} onClick={() => handleSelectProject(project.id)} />
                ))}
              </div>

              {filteredProjects.length === 0 && (
                <div className="text-center py-16 bg-white rounded-2xl shadow-sm">
                  <div className="text-6xl mb-4">🔍</div>
                  <p className="text-slate-600 text-lg">No projects found matching "{query}"</p>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="detail"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="space-y-6"
            >
              {/* Back + CTA */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => handleBackToProjects()}
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 shadow-sm"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Back to Projects
                  </button>
                  <div>
                    <div className="text-sm text-slate-500">Project</div>
                    <div className="font-semibold text-slate-900">{currentProject?.name}</div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={handleAddStageClick}
                    disabled={isAddStageDisabled}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow"
                  >
                    <Plus className="w-4 h-4" />
                    Add Stage
                  </button>
                </div>
              </div>

              {/* Stage accordions */}
              <div className="space-y-4">
                {projectStages.length === 0 ? (
                  <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center">
                    <p className="text-slate-600">No stages found for this project yet.</p>
                    <div className="flex items-center gap-3">
                      {(userRole === "manager" || userRole === "admin") && (
                        <button
                          onClick={handleAddStageClick}
                          disabled={isAddStageDisabled}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Plus className="w-4 h-4" />
                          Add Stage
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  projectStages.map((stage) => (
                    <StageAccordion
                      key={stage.id}
                      stage={{
                        id: stage.id,
                        projectId: stage.projectId || selectedProjectId || "",
                        name: stage.name || "Unnamed Stage",
                        startDate: (stage as any).startDate || "",
                        endDate: (stage as any).endDate || "",
                        owner: stage.owner || "Unassigned",
                        status: stage.status || "pending",
                        remarks: (stage as any).remarks || (stage as any).notes || "",
                        progress: typeof (stage as any).progress === "number" ? (stage as any).progress : Math.round(progressByStage[stage.id] || 0),
                        completion: Math.round(progressByStage[stage.id] || 0),
                      }}
                      milestones={milestoneMap.get(stage.id) || []}
                      onAddMilestone={() => openAddMilestoneModal(stage.id)}
                      onEdit={(m: any) => openEditMilestoneModal(m)}
                      onDelete={(m: any) => handleDeleteMilestone(m)}
                      onEditStage={() => {
                        const latestStage = projectStages.find(s => s.id === stage.id);
                        setStageModalMode("edit");
                        setEditingStage(latestStage || stage);
                        setIsStageModalOpen(true);
                      }}
                      onDeleteStage={() => handleDeleteStage(stage.id)}
                      projectId={selectedProjectId || undefined}
                      loading={loadingProjectDetail}
                      onRefresh={(pid?: string) => loadProjectDetail(pid ?? selectedProjectId)}
                    />
                  ))
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Milestone modal */}
        <MilestoneModal
          isOpen={!!addModalStageId || !!editingMilestone}
          mode={milestoneModalMode}
          milestone={editingMilestone}
          stageId={addModalStageId ?? editingMilestone?.stageId ?? null}
          projectId={selectedProjectId ?? null}
          apiBase={API_BASE}
          onClose={() => {
            setAddModalStageId(null);
            setEditingMilestone(null);
          }}
          onSaved={onMilestoneSaved}
        />

        {/* Stage modal */}
        <StageModal
          isOpen={isStageModalOpen}
          mode={stageModalMode}
          stage={editingStage}
          onClose={() => {
            setIsStageModalOpen(false);
            setEditingStage(null);
          }}
          onSubmit={stageModalMode === "add" ? handleAddStage : handleEditStage}
        />

        {/* Delete confirmation */}
        <DeleteConfirmationModal isOpen={!!deletingItem} type={deleteModalType} item={deletingItem} onClose={() => setDeletingItem(null)} onConfirm={confirmDelete} />
      </div>
    </div>
  );
};

export default WorkflowAndClosure;
