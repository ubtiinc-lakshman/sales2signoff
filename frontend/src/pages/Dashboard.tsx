 
// src/pages/Dashboard.tsx
import React, { useEffect, useState, useMemo } from "react";
import { Layers, Clock, AlertCircle, CheckCircle2 } from "lucide-react";
import { Chart } from "react-google-charts";
import axios from "axios";
 
const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000";
 
interface Project {
  id: string;
  name: string;
  status?: string;
  stage?: string;
  endDate?: string | null;
  actualEndDate?: string | null;
  progress?: number;
  estimatedHours?: number | null;
  actualHours?: number;
}
 
interface Stage {
  id: string;
  projectId: string;
  name: string;
  status: string;
  endDate?: string | null;
}
 
interface Task {
  id: string;
  projectId: string;
  name?: string;
  status?: string;
  actualHours?: number | null;
}
 
export default function Dashboard() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
 
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [projRes, stageRes, taskRes] = await Promise.all([
          axios.get(`${API_BASE}/projects/`),
          axios.get(`${API_BASE}/stages/`),
          axios.get(`${API_BASE}/tasks/`),
        ]);
 
        setProjects(Array.isArray(projRes.data) ? projRes.data : []);
        setStages(Array.isArray(stageRes.data) ? stageRes.data : []);
        setTasks(Array.isArray(taskRes.data) ? taskRes.data : []);
      } catch (err) {
        console.error("API Error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);
 
  const today = useMemo(() => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    return date;
  }, []);
 
  const overdueProjects = useMemo(() => {
    return projects.filter((project) => {
      const endDate = project.endDate ? new Date(project.endDate) : null;
      const actualEndDate = project.actualEndDate ? new Date(project.actualEndDate) : null;
      const status = project.status?.toLowerCase().trim();
 
      const missedDeadlineStillOpen =
        actualEndDate === null &&
        endDate !== null &&
        endDate < today &&
        status === "in progress";
 
      const finishedLate =
        actualEndDate !== null &&
        endDate !== null &&
        actualEndDate > endDate;
 
      return missedDeadlineStillOpen || finishedLate;
    }).length;
  }, [projects, today]);
 
  const totalProjects = projects.length;
  const activeProjects = projects.filter(p =>
    !["closed", "rejected", "completed"].includes(p.status?.toLowerCase() || "")
  ).length;
 
  const completedProjects = useMemo(() => {
    return projects.filter(p => p.status?.toLowerCase().trim() === "completed").length;
  }, [projects]);
 
  const stageDistribution = useMemo(() => {
    const CANONICAL_STAGES = [
      "Lead & Initial Call", "Proposal", "NDA", "Assessment",
      "POC / Pilot", "Project Implementation", "Sign-Off", "PO Raise"
    ];
    const colors = [
      "bg-gradient-to-br from-indigo-500 to-purple-600",
      "bg-gradient-to-br from-emerald-500 to-teal-600",
      "bg-gradient-to-br from-amber-500 to-orange-600",
      "bg-gradient-to-br from-rose-500 to-pink-600",
      "bg-gradient-to-br from-cyan-500 to-blue-600",
      "bg-gradient-to-br from-violet-500 to-purple-700",
      "bg-gradient-to-br from-pink-500 to-rose-600",
      "bg-gradient-to-br from-lime-500 to-green-600",
    ];
    const activeCount: Record<string, Set<string>> = {};
 
    stages.forEach(stage => {
      if (stage.status?.toLowerCase() === "in progress") {
        const name = stage.name?.trim();
        if (name) {
          if (!activeCount[name]) activeCount[name] = new Set<string>();
          activeCount[name].add(stage.projectId);
        }
      }
    });
 
    return CANONICAL_STAGES.map((stageName, index) => {
      const projectSet = activeCount[stageName] || new Set<string>();
      return { name: stageName, value: projectSet.size, color: colors[index] };
    });
  }, [stages]);
 
    const statusPieData = useMemo(() => {
    const counts: Record<string, number> = {};
    projects.forEach(p => {
      const status = p.status?.trim() || "Unknown";
      const label = status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
      counts[label] = (counts[label] || 0) + 1;
    });
    return [["Status", "Projects"], ...Object.entries(counts)];
  }, [projects]);
 
// 1. Updated progressData – wrap long names with <br/>
const progressData = useMemo(() => {
  const data: any[][] = [
    ["Project", "Progress %", { role: "style" }, { role: "annotation" }, { role: "tooltip", p: { html: true } }],
  ];
 
  projects
    .filter(p => typeof p.progress === "number")
    .sort((a, b) => (b.progress || 0) - (a.progress || 0))
    .forEach(p => {
      const value = Math.round(p.progress || 0);
      const color = value >= 90 ? "#172554" : value >= 70 ? "#1e40af" : value >= 50 ? "#2563eb" : "#3b82f6";
 
      // Wrap very long names (every ~30 chars) → multi-line label
      const wrappedName = p.name.replace(/(.{30,32}\s)/g, "$1<br/>");
 
      const tooltip = `<div style="padding:14px; background:#0f172a; color:#e2e8f0; border-radius:8px; min-width:280px; font-family:system-ui;">
        <div style="font-weight:700; color:#93c5fd; font-size:15px;">${p.name}</div>
        <div style="margin-top:8px; font-size:14px;">Progress: <strong style="color:#86efac;">${value}%</strong></div>
      </div>`;
 
      data.push([wrappedName, value, color, `${value}%`, tooltip]);
    });
 
  return data;
}, [projects]);
 
  const hoursChartData = useMemo(() => {
    const actualMap = new Map<string, number>();
    tasks.forEach(t => {
      if (t.projectId && t.actualHours != null) {
        const current = actualMap.get(t.projectId) || 0;
        actualMap.set(t.projectId, current + t.actualHours);
      }
    });
    return projects
      .map(p => {
        const est = p.estimatedHours || 0;
        const act = actualMap.get(p.id) || 0;
        const display =  p.name;
        return { fullName: p.name, displayName: display, estimated: est, actual: act };
      })
      .filter(p => p.estimated > 0 || p.actual > 0)
      .sort((a, b) => (b.estimated + b.actual) - (a.estimated + a.actual));
  }, [projects, tasks]);
 
  const taskHoursChartData = useMemo(() => {
    const completed = tasks.filter(t =>
      ["completed", "closed", "finished"].includes(t.status?.toLowerCase() || "")
    );
    const taskNames = Array.from(new Set(completed.map(t => t.name?.trim()).filter(Boolean))).sort();
    if (taskNames.length === 0) return { headers: [], rows: [] };
 
    const headers = ["Project", ...taskNames, { role: "tooltip", type: "string", p: { html: true } }];
    const rows = projects.map(p => {
      const projectTasks = completed.filter(t => t.projectId === p.id);
      const display = p.name;
      const row: any[] = [display];
      let tooltip = `<div style="padding:12px; background:#0f172a; color:#e2e8f0; border-radius:8px; min-width:200px; border:1px solid #334155;">
        <div style="font-weight:600; color:#93c5fd; margin-bottom:6px;">${p.name}</div>`;
      let hasData = false;
 
      taskNames.forEach(name => {
        const task = projectTasks.find(t => t.name?.trim() === name);
        const hrs = task?.actualHours || 0;
        row.push(hrs);
        if (hrs > 0) {
          hasData = true;
          tooltip += `<div style="margin:4px 0; font-size:13px;">
            <span style="color:#c4b5fd;">${name}</span>:
            <strong style="color:#86efac;">${hrs.toFixed(1)}h</strong>
          </div>`;
        }
      });
      tooltip += hasData ? "</div>" : "<em style='color:#64748b;'>No completed tasks</em></div>";
      row.push(tooltip);
      return row;
    });
    return { headers, rows };
  }, [projects, tasks]);
 
  const stats = [
    { label: "Total Projects", value: totalProjects, icon: Layers, gradient: "from-blue-500 to-cyan-500" },
    { label: "Active Projects", value: activeProjects, icon: Clock, gradient: "from-emerald-500 to-teal-500" },
    { label: "Overdue Projects", value: overdueProjects, icon: AlertCircle, gradient: "from-rose-500 to-pink-500" },
    { label: "Completed Projects", value: completedProjects, icon: CheckCircle2, gradient: "from-green-500 to-emerald-600" },
  ];
 
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-xl font-light text-white/90">Loading dashboard...</div>
      </div>
    );
  }
 
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-blue-50 p-6">
      <div className="max-w-7xl mx-auto space-y-8">
 
        {/* 4 Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 hover:shadow-xl transition-shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-3xl font-bold text-gray-900">{stat.value}</div>
                    <div className="text-sm font-medium text-gray-600 mt-1">{stat.label}</div>
                  </div>
                  <div className={`p-3 rounded-xl bg-gradient-to-br ${stat.gradient}`}>
                    <Icon className="w-7 h-7 text-white" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
 
        {/* 1 & 2: Pie Chart + Progress Bar (Side by Side) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Projects by Status */}
          <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
            <h3 className="text-lg font-semibold mb-4 text-gray-800">Projects by Status</h3>
            <Chart
              chartType="PieChart"
              width="100%"
              height="380px"
              data={statusPieData}
              options={{
                pieHole: 0.45,
                colors: ["#172554","#1e40af","#2563eb","#3b82f6","#60a5fa","#93c5fd","#bfdbfe","#e0f2fe"],
                legend: { position: "bottom", textStyle: { fontSize: 12 } },
                pieSliceText: "percentage",
                chartArea: { width: "88%", height: "78%" },
              }}
            />
          </div>
 
{/* Project Progress % – FULL PROJECT NAMES (No Truncation!) */}
<div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
  <h3 className="text-lg font-semibold mb-4 text-gray-800">Project Progress %</h3>
 
  <div className="overflow-y-auto max-h-96 pr-2 scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-gray-100">
    {progressData.length > 1 ? (
      <Chart
        chartType="BarChart"
        width="100%"
        height={`${Math.max(450, progressData.length * 52)}px`}
        data={progressData}
        options={{
          bars: "horizontal",
 
          // THIS IS THE KEY: Enable HTML in labels so long names wrap properly
          vAxis: {
            textStyle: { fontSize: 11, color: "#374151" },
            format: "html",                    // ← Crucial for <br/> and wrapping
          },
 
          hAxis: {
            minValue: 0,
            maxValue: 100,
            format: "#'%'",
            textStyle: { fontSize: 11 },
          },
 
          legend: { position: "none" },
          annotations: {
            textStyle: { fontSize: 13, bold: true, color: "#ffffff" },
          },
          tooltip: { isHtml: true },
 
          // Give more space on the left for long project names
          chartArea: {
            width: "70%",
            height: "88%",
            left: "30%",   // ← Critical: pushes bars right, gives room for names
          },
 
          bar: { groupWidth: "82%" },
          backgroundColor: "transparent",
        }}
      />
    ) : (
      <div className="h-80 flex items-center justify-center text-gray-500">
        No progress data available
      </div>
    )}
  </div>
</div>
        </div>
 
        {/* 3: 8 Stage Circles */}
        <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
          <h2 className="text-xl font-semibold text-center mb-8 text-gray-800">Project by Stages</h2>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-6">
            {stageDistribution.map((item) => (
              <div key={item.name} className="text-center">
                <div className={`w-20 h-20 ${item.color} rounded-full flex items-center justify-center mx-auto shadow-lg hover:scale-105 transition-transform`}>
                  <span className="text-3xl font-bold text-white">{item.value}</span>
                </div>
                <p className="mt-3 text-xs font-medium text-gray-700 leading-tight">
                  {item.name}
                </p>
              </div>
            ))}
          </div>
        </div>
 
        {/* 4 & 5: Hours Charts (Side by Side) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Estimated vs Actual Hours */}
          <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
  <h3 className="text-lg font-semibold mb-4 text-gray-800">Estimated vs Utilized Hours</h3>
  {hoursChartData.length > 0 ? (
    <Chart
      chartType="ColumnChart"
      width="100%"
      height="380px"
      data={[
        ["Project", "Estimated", "Actual", { role: "tooltip", type: "string", p: { html: true } }],
        ...hoursChartData.map(p => [
          p.displayName, p.estimated, p.actual,
          `<div style="padding:12px; background:#0f172a; color:#e2e8f0; border-radius:8px; min-width:180px;">
            <strong style="color:#93c5fd;">${p.fullName}</strong><br/>
            Est: <strong style="color:#3b82f6;">${p.estimated}h</strong> |
            Act: <strong style="color:#1e40af;">${p.actual}h</strong>
          </div>`
        ])
      ]}
      options={{
        colors: ["#3b82f6", "#172554"],  // ← Changed from #93c5fd to #3b82f6 (darker, richer blue)
        legend: { position: "top" },
        hAxis: { slantedText: true, slantedTextAngle: 28 },
        chartArea: { width: "80%", height: "70%" },
        tooltip: { isHtml: true },
      }}
    />
  ) : <p className="text-center py-32 text-gray-500">No hours recorded</p>}
</div>
 
          {/* Task Hours by Type */}
          <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
            <h3 className="text-lg font-semibold mb-4 text-gray-800">Project Tasks by Utilized Hours</h3>
            {taskHoursChartData.rows.length > 0 ? (
              <Chart
                chartType="ColumnChart"
                width="100%"
                height="380px"
                data={[taskHoursChartData.headers, ...taskHoursChartData.rows]}
                options={{
                  isStacked: true,
                  bar: { groupWidth: "75%" },
                  colors: ["#172554","#1e40af","#2563eb","#3b82f6","#60a5fa","#93c5fd","#bfdbfe","#e0f2fe"],
                  legend: { position: "none" },
                  hAxis: { slantedText: true, slantedTextAngle: 28 },
                  vAxis: { title: "Actual Hours" },
                  tooltip: { isHtml: true },
                  chartArea: { width: "80%", height: "68%" },
                }}
              />
            ) : <p className="text-center py-32 text-gray-500">No completed tasks</p>}
          </div>
        </div>
 
      </div>
    </div>
  );
}
 