// src/components/ProjectCard.tsx
import React, { useEffect, useState } from "react";
import { User, ArrowRight, Check, Lock } from "lucide-react";
import axios from "axios";
import { getApiBase } from "../config/api-helper";

interface ProjectCardProps {
  project: {
    id: string;
    name: string;
    manager: string;
    progress: number;
    status: string;
    icon?: string;
    iconBg?: string;
  };
  onClick: () => void;

  // Optional integration hooks (non-breaking — card works without them)
  apiBase?: string;
  enableHoverPreview?: boolean; // default false
  onStageAddTask?: (stageId: string) => void; // called when stage bubble clicked (if provided)
  onRefreshed?: () => void; // parent refresh callback
}

const DEFAULT_API = getApiBase();
const STAGE_BLOCKS = [
  { key: "lead_initial_call", label: "Lead" },
  { key: "proposal", label: "Proposal" },
  { key: "nda", label: "NDA" },
  { key: "assessment", label: "Assess" },
  { key: "poc_pilot", label: "POC" },
  { key: "project_implementation", label: "Impl" },
  { key: "sign_off", label: "SignOff" },
  { key: "po_raise", label: "PO" },
];

const ProjectCard: React.FC<ProjectCardProps> = ({
  project,
  onClick,
  apiBase = DEFAULT_API,
  enableHoverPreview = false,
  onStageAddTask,
  onRefreshed,
}) => {
  const [stages, setStages] = useState<any[] | null>(null);
  const [hoverPreview, setHoverPreview] = useState<null | {
    stageId: string;
    tasks: any[];
    estimatedHours: number;
    actualHours: number;
  }>(null);
  const [loadingStages, setLoadingStages] = useState(false);

  // load stages once (non-blocking)
  useEffect(() => {
    if (!enableHoverPreview) return;
    let mounted = true;
    const load = async () => {
      setLoadingStages(true);
      try {
        const res = await axios.get(`${apiBase}/stages/by-project/${project.id}`);
        if (mounted) setStages(res.data || []);
      } catch (err) {
        if (mounted) setStages([]);
        console.debug("ProjectCard: failed to load stages", err);
      } finally {
        if (mounted) setLoadingStages(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [apiBase, project.id, enableHoverPreview]);

  useEffect(() => {
      const fetchProgress = async () => {
        try {
          const res = await axios.get(`${apiBase}/projects/${project.id}/progress`);
          setProjectProgress(res.data.progress);
        } catch (err) {
          console.debug("Failed to load project progress, using fallback", err);
          setProjectProgress(project.progress || 0);
        }
      };

      if (project.id) {
        fetchProgress();
      }
    }, [project.id, apiBase]);

  // open preview: fetch tasks + progress for stage
  const openStagePreview = async (stageId: string) => {
    if (!enableHoverPreview) return;
    try {
      const [tRes, pRes] = await Promise.allSettled([
        axios.get(`${apiBase}/tasks/by-stage/${stageId}`),
        axios.get(`${apiBase}/stages/${stageId}/progress`),
      ]);
      const tasks = tRes.status === "fulfilled" ? tRes.value.data : [];
      const prog = pRes.status === "fulfilled" ? pRes.value.data : { estimatedHours: 0, actualHours: 0 };
      setHoverPreview({
        stageId,
        tasks,
        estimatedHours: prog.estimatedHours || 0,
        actualHours: prog.actualHours || 0,
      });
    } catch (err) {
      setHoverPreview(null);
    }
  };

  const closePreview = () => setHoverPreview(null);
  const [projectProgress, setProjectProgress] = useState<number>(0);

  // when clicking a stage bubble: either navigate to project (default) or call onStageAddTask if supplied
  const handleStageClick = (stageId?: string) => {
    // default action: open project detail
    onClick();
    if (stageId && onStageAddTask) {
      // small delay so parent sees selected project first
      setTimeout(() => onStageAddTask(stageId), 150);
    }
  };

  // helper: map block to stage (preference order: blockKey, name heuristic)
  const findStageForBlock = (blockKey: string) => {
    if (!stages) return null;
    return stages.find((s) => (s.blockKey && s.blockKey === blockKey) || (s.name || "").toLowerCase().includes(blockKey.split("_")[0]));
  };

  // Keep your original styling and markup exactly; below we only add the small bubbles row
  const getStatusInfo = () => {
    if (project.progress === 100) {
      return { label: "Completed", className: "bg-green-100 text-green-700" };
    } else if (project.progress >= 50) {
      return { label: "In Progress", className: "bg-blue-100 text-blue-700" };
    } else {
      return { label: "Starting", className: "bg-orange-100 text-orange-700" };
    }
  };

  const getProgressColor = () => {
    if (projectProgress >= 100) {
      return "bg-gradient-to-r from-green-500 to-emerald-600";
    } else if (projectProgress >= 75) {
      return "bg-gradient-to-r from-blue-500 to-blue-700";
    } else if (projectProgress >= 50) {
      return "bg-gradient-to-r from-cyan-500 to-blue-600";
    } else if (projectProgress >= 25) {
      return "bg-gradient-to-r from-yellow-500 to-amber-600";
    } else {
      return "bg-gradient-to-r from-orange-500 to-red-600";
    }
  };

  const statusInfo = getStatusInfo();

  return (
    <div
      onClick={onClick}
      className="group bg-white rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden cursor-pointer border border-slate-100 hover:border-blue-200"
    >
      {/* Card Content */}
      <div className="p-6">
        {/* Icon and Menu */}
        <div className="flex items-start justify-between mb-4">
          <div
            className={`w-14 h-14 rounded-xl ${
              project.iconBg || "bg-gradient-to-br from-blue-400 to-blue-600"
            } flex items-center justify-center text-2xl shadow-lg group-hover:scale-110 transition-transform duration-300`}
          >
            {project.icon || "📁"}
          </div>
          <button className="text-slate-400 hover:text-slate-600 transition-colors">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
            </svg>
          </button>
        </div>

        {/* Project Name */}
        <h3 className="text-lg font-bold text-slate-900  line-clamp-2 min-h-[3.5rem] group-hover:text-blue-600 transition-colors">
          {project.name}
        </h3>

        {/* Status Badge */}
        <div className="mb-4">
          <span
            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${statusInfo.className}`}
          >
            {statusInfo.label}
          </span>
        </div>

        {/* Manager Info */}
        <div className="flex items-center gap-2 text-sm text-slate-600 mb-4">
          <User className="w-4 h-4" />
          <span>Manager: {project.manager}</span>
        </div>

        {/* Progress Section */}
        <div className="space-y-2 mb-5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-600">Progress</span>
            <span className="font-bold text-slate-900">
              {projectProgress}%
            </span>
          </div>

          {/* Progress Bar */}
          <div className="relative w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${getProgressColor()}`}
              style={{ width: `${projectProgress}%` }}
            />
          </div>
        </div>

        {/* Stage bubbles (keeps the card compact; only rendered when enabled) */}
        {enableHoverPreview && (
          <div className="mt-3 flex items-center gap-3">
            {STAGE_BLOCKS.map((b) => {
              const st = findStageForBlock(b.key);
              const pct = st ? Math.round(st._progress ?? 0) : 0;
              const completed = pct >= 100;
              return (
                <div
                  key={b.key}
                  onMouseEnter={(e) => { e.stopPropagation(); st && openStagePreview(st.id); }}
                  onMouseLeave={(e) => { e.stopPropagation(); closePreview(); }}
                  onClick={(e) => { e.stopPropagation(); handleStageClick(st?.id); }}
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium transition ${completed ? "bg-green-100 text-green-600 border border-green-300" : pct > 0 ? "bg-blue-50 text-blue-600 border border-blue-200" : "bg-slate-100 text-slate-400 border border-slate-200"}`}>
                    {completed ? <Check className="w-4 h-4" /> : (pct > 0 ? `${pct}%` : <Lock className="w-4 h-4" />)}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Hover preview card */}
        {hoverPreview && (
          <div className="mt-3 p-3 bg-slate-50 rounded border text-sm" onMouseEnter={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <div>
                <div className="font-medium">Tasks: {hoverPreview.tasks.length}</div>
                <div className="text-xs text-slate-500">Est: {hoverPreview.estimatedHours}h · Actual: {hoverPreview.actualHours}h</div>
              </div>
              <div>
                <button onClick={(e) => { e.stopPropagation(); closePreview(); }} className="text-xs px-2 py-1">Close</button>
              </div>
            </div>

            <div className="mt-2 space-y-2 max-h-36 overflow-auto">
              {hoverPreview.tasks.length === 0 ? <div className="text-xs text-slate-500">No tasks</div> : hoverPreview.tasks.map((t) => (
                <div key={t.id} className="flex items-center justify-between bg-white p-2 rounded">
                  <div className="min-w-0">
                    <div className="text-sm truncate">{t.title}</div>
                    <div className="text-xs text-slate-500">{(t.estimatedHours || 0)}h · {t.status}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* View Workflow Button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onClick();
          }}
          className="w-full py-2.5 px-4 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-medium rounded-lg transition-all duration-200 shadow-sm hover:shadow-md flex items-center justify-center gap-2 mt-5"
        >
          <span>View Workflow</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default ProjectCard;
