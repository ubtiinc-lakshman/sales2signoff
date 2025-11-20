import React, { useCallback, useEffect, useMemo, useState } from "react";
import { TrendingUp, Clock, CheckCircle, AlertCircle } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import axios from "axios";

/**
 * Safe client-side API base resolution for Vite / CRA / Next / runtime-injected envs
 */
function getApiBase(): string {
  // 1) try Vite's import.meta.env (do not wrap in typeof import checks)
  try {
    // @ts-ignore - import.meta is a Vite/browser ESM feature
    const v = (import.meta as any)?.env?.VITE_API_BASE || (import.meta as any)?.env?.API_BASE;
    if (v) return String(v).replace(/\/$/, "");
  } catch {
    // ignore if import.meta isn't supported in this transform environment
  }

  // 2) try runtime-injected window.__ENV__ (optional pattern)
  try {
    // @ts-ignore
    if (typeof window !== "undefined" && (window as any).__ENV__) {
      // @ts-ignore
      const wenv = (window as any).__ENV__;
      const v = wenv.VITE_API_BASE || wenv.REACT_APP_API_BASE || wenv.NEXT_PUBLIC_API_BASE || wenv.API_BASE;
      if (v) return String(v).replace(/\/$/, "");
    }
  } catch {
    // ignore
  }

  // 3) guarded process.env (CRA / Next)
  try {
    // eslint-disable-next-line no-undef
    if (typeof process !== "undefined" && (process as any).env) {
      const p: any = (process as any).env;
      const v = p.VITE_API_BASE || p.REACT_APP_API_BASE || p.NEXT_PUBLIC_API_BASE || p.API_BASE;
      if (v) return String(v).replace(/\/$/, "");
    }
  } catch {
    // ignore
  }

  // 4) final fallback
  return "http://127.0.0.1:8000";
}

const API_BASE = getApiBase();

/** Normalized local models */
type ProjectModel = { id: string; name: string; status?: string; progress?: number; approvalsStatus?: string; raw?: any };
type StageModel = { id: string; name: string; status?: string; projectId?: string; raw?: any };
type TaskModel = { id: string; name: string; status?: string; estimatedHours?: number; stageId?: string; projectId?: string; raw?: any };

interface DashboardProps {
  localStorageKey?: string;
}

function readStoredSession(keys: string[]) {
  for (const key of keys) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed;
    } catch {
      // ignore parse errors
    }
  }
  return null;
}

export default function Dashboard({ localStorageKey }: DashboardProps) {
  const [projects, setProjects] = useState<ProjectModel[]>([]);
  const [stages, setStages] = useState<StageModel[]>([]);
  const [tasks, setTasks] = useState<TaskModel[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [storedUser, setStoredUser] = useState<any | null>(null);

  // read session from localStorage
  useEffect(() => {
    const keys = localStorageKey ? [localStorageKey] : ["user", "auth", "session", "appUser", "currentUser", "df_session"];
    const s = readStoredSession(keys);
    setStoredUser(s);
  }, [localStorageKey]);

  // normalization helpers
  const normalizeProject = useCallback((p: any): ProjectModel => {
    const id = p.id ?? p.projectId ?? p._id ?? String(p.id ?? p.projectId ?? Date.now());
    const name = (p.name ?? p.title ?? p.displayName ?? "").toString().trim() || "Untitled Project";
    const progress = Number(p.progress ?? p.percentage ?? 0) || 0;
    return { id, name, progress, status: p.status, approvalsStatus: p.approvalsStatus, raw: p };
  }, []);

  const normalizeStage = useCallback((s: any): StageModel => {
    const id = s.id ?? s.stageId ?? s._id ?? String(s.id ?? s.stageId ?? Date.now());
    const name = (s.name ?? s.title ?? "").toString().trim() || "Unnamed Stage";
    return { id, name, status: s.status ?? "not_started", projectId: s.projectId ?? s.project_id, raw: s };
  }, []);

  const normalizeTask = useCallback((t: any): TaskModel => {
    const id = t.id ?? t.taskId ?? t._id ?? String(t.id ?? t.taskId ?? Date.now());
    const name = (t.name ?? t.title ?? "").toString().trim() || "Untitled";
    const estimatedHours = typeof t.estimatedHours === "number" ? t.estimatedHours : Number(t.estimated_hours ?? 0) || 0;
    return {
      id,
      name,
      status: t.status ?? "not_started",
      estimatedHours,
      stageId: t.stageId ?? t.stage_id,
      projectId: t.projectId ?? t.project_id,
      raw: t,
    };
  }, []);

  // fetch projects
  const loadProjects = useCallback(async () => {
    setLoadingProjects(true);
    try {
      const res = await axios.get(`${API_BASE}/projects/`);
      const list = Array.isArray(res.data) ? res.data : [];
      const normalized = list.map(normalizeProject);
      setProjects(normalized);
      if (!selectedProjectId && normalized.length) setSelectedProjectId(normalized[0].id);
    } catch (err) {
      console.error("Failed to load projects", err);
      setProjects([]);
    } finally {
      setLoadingProjects(false);
    }
  }, [normalizeProject, selectedProjectId]);

  // fetch stages + tasks for project
  const loadProjectDetail = useCallback(
    async (projectId: string | null) => {
      if (!projectId) {
        setStages([]);
        setTasks([]);
        return;
      }
      setLoadingDetail(true);
      try {
        const sRes = await axios.get(`${API_BASE}/stages/by-project/${projectId}`);
        const stageList = Array.isArray(sRes.data) ? sRes.data : [];
        const normalizedStages = stageList.map(normalizeStage);
        setStages(normalizedStages);

        const taskPromises = normalizedStages.map((st) =>
          axios.get(`${API_BASE}/tasks/by-stage/${st.id}`).then((r) => (Array.isArray(r.data) ? r.data.map((t: any) => ({ ...t, stageId: st.id })) : [])).catch(() => [])
        );
        const taskArrays = await Promise.all(taskPromises);
        const allRawTasks = taskArrays.flat();
        const normalizedTasks = allRawTasks.map(normalizeTask);
        setTasks(normalizedTasks);
      } catch (err) {
        console.error("Failed to load project detail", err);
        setStages([]);
        setTasks([]);
      } finally {
        setLoadingDetail(false);
      }
    },
    [normalizeStage, normalizeTask]
  );

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (selectedProjectId) loadProjectDetail(selectedProjectId);
  }, [selectedProjectId, loadProjectDetail]);

  // refresh on global event
  useEffect(() => {
    const handler = (e: any) => {
      const pid = e?.detail?.projectId ?? selectedProjectId;
      if (pid) {
        loadProjects();
        loadProjectDetail(pid);
      } else {
        loadProjects();
      }
    };
    window.addEventListener("workflow:updated", handler);
    return () => window.removeEventListener("workflow:updated", handler);
  }, [loadProjects, loadProjectDetail, selectedProjectId]);

  // derived stats
  const totalProjects = projects.length;
  const activeProjects = projects.filter((p) => (p.status ?? "").toString().toLowerCase() === "active").length;
  const completedProjects = projects.filter((p) => (p.status ?? "").toString().toLowerCase() === "completed").length;
  const pendingApprovals = projects.filter((p) => (p.approvalsStatus ?? "").toString().toLowerCase() === "pending").length;

  const projectProgressData = projects.map((p) => ({ name: (p.name || "Untitled").substring(0, 18), progress: p.progress ?? 0 }));

  const stageStatusData = [
    { name: "Not Started", value: stages.filter((s) => s.status === "not_started").length },
    { name: "In Progress", value: stages.filter((s) => s.status === "in_progress").length },
    { name: "Completed", value: stages.filter((s) => s.status === "completed").length },
  ];

  const taskStatusData = [
    { name: "Pending", value: tasks.filter((t) => t.status === "pending").length },
    { name: "In Progress", value: tasks.filter((t) => t.status === "in_progress").length },
    { name: "Review", value: tasks.filter((t) => t.status === "review").length },
    { name: "Completed", value: tasks.filter((t) => t.status === "completed").length },
  ];

  const COLORS = ["#ef4444", "#f59e0b", "#10b981", "#3b82f6"];

  const currentUser = useMemo(() => {
    const s = storedUser;
    if (!s) return null;
    const first = s.FirstName ?? s.firstName ?? "";
    const last = s.LastName ?? s.lastName ?? "";
    const email = s.EmailAddress ?? s.email ?? s.UserName ?? "";
    const name = `${first} ${last}`.trim() || s.UserName || email || null;
    return { name, email, tenantName: s.TenantName ?? s.organizationName ?? null, raw: s };
  }, [storedUser]);

  return (
    <div className="space-y-8">
      <div className="bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-600 rounded-xl p-8 text-white shadow-lg">
        <h1 className="text-4xl font-bold mb-2">Welcome back, {currentUser?.name ?? "User"}!</h1>
        <p className="text-blue-100 text-lg">{currentUser?.tenantName ? `${currentUser.tenantName} • ` : ""}Monitor all projects, stages, and tasks in your portfolio</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: "Total Projects", value: totalProjects, icon: TrendingUp, color: "text-blue-600 bg-blue-50", trend: "+2 this month" },
          { label: "Active Projects", value: activeProjects, icon: Clock, color: "text-yellow-600 bg-yellow-50", trend: "In progress" },
          { label: "Completed Projects", value: completedProjects, icon: CheckCircle, color: "text-green-600 bg-green-50", trend: "Successfully delivered" },
          { label: "Pending Approvals", value: pendingApprovals, icon: AlertCircle, color: "text-orange-600 bg-orange-50", trend: "Awaiting review" },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="bg-white rounded-lg p-6 shadow-sm border border-slate-200 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <p className="text-sm font-medium text-slate-600">{stat.label}</p>
                  <p className="text-3xl font-bold text-slate-900 mt-1">{stat.value}</p>
                </div>
                <div className={`p-3 rounded-lg ${stat.color}`}>
                  <Icon className="w-6 h-6" />
                </div>
              </div>
              <p className="text-xs text-slate-500">{stat.trend}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg p-6 shadow-sm border border-slate-200">
          <h3 className="text-lg font-bold text-slate-900 mb-4">Project Progress</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={projectProgressData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} />
              <YAxis />
              <Tooltip />
              <Bar dataKey="progress" fill="#3b82f6" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-lg p-6 shadow-sm border border-slate-200">
          <h3 className="text-lg font-bold text-slate-900 mb-4">Stage Status</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie data={stageStatusData} cx="50%" cy="50%" labelLine={false} label={(entry: any) => `${entry.name}: ${entry.value}`} outerRadius={80} fill="#8884d8" dataKey="value">
                {stageStatusData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white rounded-lg p-6 shadow-sm border border-slate-200">
        <h3 className="text-lg font-bold text-slate-900 mb-4">Task Status Overview</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {taskStatusData.map((item) => (
            <div key={item.name} className="text-center p-4 rounded-lg bg-slate-50">
              <p className="text-2xl font-bold text-slate-900">{item.value}</p>
              <p className="text-sm text-slate-600">{item.name}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-lg p-6 shadow-sm border border-slate-200">
        <h3 className="text-lg font-bold text-slate-900 mb-4">Recent Activity</h3>
        <div className="space-y-4">
          {[
            { title: "Backend Development stage - In Progress", desc: "Michael Torres updated the stage progress to 60%", time: "2 hours ago" },
            { title: "Login & Registration UI task assigned", desc: "Task assigned to Sarah Chen for TechStartup project", time: "5 hours ago" },
            { title: "Design & Architecture stage created", desc: "New stage added to TechStartup Web Platform project", time: "1 day ago" },
          ].map((activity, idx) => (
            <div key={idx} className="border-b border-slate-200 pb-4 last:border-b-0">
              <p className="font-medium text-slate-900">{activity.title}</p>
              <p className="text-sm text-slate-600">{activity.desc}</p>
              <p className="text-xs text-slate-500 mt-1">{activity.time}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
