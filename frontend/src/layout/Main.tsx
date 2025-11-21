import React, { useEffect, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  FolderOpen,
  FileCheck2,
  ChevronDown,
  Menu,
  X,
  Sun,
  Moon,
  LogOut,
  Lock,
  ExternalLink,
  Image as ImageIcon,
  File as FileIcon,
  Trash2,
  Zap,
  BookOpen,
  HelpCircle,
} from "lucide-react";
import { getDiligenceFabricSDK } from "../services/DFService";
import logo from "../assets/DF-Logo.svg";
import Swal from "sweetalert2";
import { getApiBase } from "../config/api-helper";

const API_BASE = getApiBase();
// SweetAlert2 Toast Configuration
const Toast = Swal.mixin({
  toast: true,
  position: "top-end",
  showConfirmButton: false,
  timer: 3000,
  timerProgressBar: true,
  padding: "1em",
  didOpen: (toast) => {
    toast.addEventListener("mouseenter", Swal.stopTimer);
    toast.addEventListener("mouseleave", Swal.resumeTimer);
  },
});

const getIcon = (label: string) => {
  const lowerLabel = label.toLowerCase();

  if (lowerLabel.includes("support ticket") || lowerLabel.includes("help") || lowerLabel.includes("ticket")) {
    return HelpCircle;
  }

  switch (lowerLabel) {
    case "dashboard":
      return LayoutDashboard;
    case "project workspace":
      return FolderOpen;
    case "workflow and closure":
      return FileCheck2;
    default:
      return FolderOpen;
  }
};

const Main: React.FC = () => {
  const navigate = useNavigate();
  const [appMenuItems, setAppMenuItems] = useState<any[]>([]);
  const [nestedMenuItems, setNestedMenuItems] = useState<any[]>([]);
  const [activeMenu, setActiveMenu] = useState<number | null>(null);
  const [openMenus, setOpenMenus] = useState<{ [key: number]: boolean }>({});
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [username, setUsername] = useState("");
  const [role, setRole] = useState("");
  const [darkMode, setDarkMode] = useState(false);
  const [openProfile, setOpenProfile] = useState(false);

  // Help Drawer State
  const [openHelp, setOpenHelp] = useState(false);
  const [issueName, setIssueName] = useState("");
  const [issueDescription, setIssueDescription] = useState("");
  const [category, setCategory] = useState("");
  const [severity, setSeverity] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [dragActive, setDragActive] = useState(false);

  // File Upload Handlers
  const onFileUpload = (fileList: FileList | null) => {
    if (!fileList) return;
    const accepted: File[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      if (f.type.startsWith("image/") || f.type === "application/pdf") {
        accepted.push(f);
      }
    }
    setFiles((prev) => [...prev, ...accepted]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    onFileUpload(e.dataTransfer.files);
  };

  const deleteFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // Fetch Menus
  const fetchDataMenu = async () => {
    try {
      const client = getDiligenceFabricSDK();
      const data = JSON.parse(localStorage.getItem("userData") || "{}");
      const token = data.Token;
      if (!token) {
        navigate("/login");
        return;
      }
      setUsername(data.UserName || "User");
      setRole(data.RoleName || "Member");

      const appMenuListResponse = await client
        .getApplicationRoleService()
        .getAllAccessibleMenus();

      setAppMenuItems(appMenuListResponse || []);
    } catch (error) {
      console.error("Error fetching menu:", error);
      navigate("/login");
    }
  };

  const organizeMenuHierarchy = (items: any[]) => {
    const itemMap: { [key: number]: any } = {};
    const roots: any[] = [];
    items.forEach((item) => {
      itemMap[item.AppMenuID] = { ...item, children: [] };
    });
    items.forEach((item) => {
      if (item.ParenAppMenuID === 0) {
        roots.push(itemMap[item.AppMenuID]);
      } else if (itemMap[item.ParenAppMenuID]) {
        itemMap[item.ParenAppMenuID].children.push(itemMap[item.AppMenuID]);
      }
    });
    return roots;
  };

  useEffect(() => {
    fetchDataMenu();
  }, []);

  useEffect(() => {
    if (appMenuItems.length > 0) {
      setNestedMenuItems(organizeMenuHierarchy(appMenuItems));
    }
  }, [appMenuItems]);

  const handleLogout = () => {
    localStorage.clear();
    navigate("/login");
  };

  const handleMenuClick = (item: any) => {
    let url = item.AppMenuActionURL;
    if (url?.startsWith("http")) {
      try {
        const parsed = new URL(url);
        url = parsed.pathname;
      } catch {
        console.error("Invalid URL:", url);
      }
    }
    if (url) navigate(url);
    setActiveMenu(item.AppMenuID);
  };

  // Updated handleHelpSubmit with Toast notifications
  const handleHelpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const userData = JSON.parse(localStorage.getItem("userData") || "{}");

    const userEmail = (
      userData.EmailAddress ||
      userData.Email ||
      userData.email ||
      ""
    ).toLowerCase().trim();

    const userName = userData.UserName || userData.Name || userData.name || "Guest";
    const userId = userData.UserID || userData.userId || userData.id || "";

    if (!userEmail || !userEmail.includes("@")) {
      Toast.fire({
        icon: "error",
        title: "Missing Email",
        text: "We couldn't find your email. Please log in again.",
      });
      return;
    }

    const formData = new FormData();
    formData.append("issue_name", issueName);
    formData.append("issue_description", issueDescription);
    formData.append("category", category);
    formData.append("severity", severity);
    formData.append("customer_name", userName);
    formData.append("customer_email", userEmail);
    formData.append("user_id", String(userId));

    files.forEach((file) => formData.append("attachments", file));

    try {
      const res = await fetch(`${API_BASE}/tickets/`, {
        method: "POST",
        headers: {
          Authorization: userEmail,
        },
        body: formData,
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText || "Failed to submit ticket");
      }

      const result = await res.json();

      // Send confirmation email (non-blocking)
      try {
        await fetch(`${API_BASE}/notify-new-ticket/${result.id}`, {
          method: "POST",
          headers: { Authorization: userEmail },
        });
      } catch (err) {
        console.warn("Confirmation email failed:", err);
      }

      // Success Toast
      Toast.fire({
        icon: "success",
        title: "Ticket Submitted!",
        text: "We've received your request. A confirmation email has been sent.",
      });

      // Reset form & close drawer
      setIssueName("");
      setIssueDescription("");
      setCategory("");
      setSeverity("");
      setFiles([]);
      setOpenHelp(false);

      // Notify other components
      window.dispatchEvent(new CustomEvent("ticket-created"));
    } catch (err: any) {
      console.error("Ticket submission error:", err);

      Toast.fire({
        icon: "error",
        title: "Submission Failed",
        text: err.message || "Please try again later.",
      });
    }
  };

  const renderSidebarItems = (menuItems: any[]) =>
    menuItems.map((item: any) => {
      const Icon = getIcon(item.AppMenuLabel);
      const isOpen = openMenus[item.AppMenuID] || false;

      return (
        <div key={item.AppMenuID}>
          <div
            onClick={() =>
              item.children?.length
                ? setOpenMenus((prev) => ({
                    ...prev,
                    [item.AppMenuID]: !isOpen,
                  }))
                : handleMenuClick(item)
            }
            className={`flex items-center justify-between px-4 py-2.5 rounded-lg cursor-pointer transition-all ${
              activeMenu === item.AppMenuID
                ? "bg-blue-600 text-white"
                : "hover:bg-slate-700 text-slate-200"
            }`}
          >
            <div className="flex items-center gap-3">
              <Icon className="w-5 h-5" />
              <span className="text-sm font-medium">{item.AppMenuLabel}</span>
            </div>
            {item.children?.length > 0 && (
              <ChevronDown
                className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
              />
            )}
          </div>

          {isOpen && item.children?.length > 0 && (
            <div className="ml-6 mt-1 space-y-1 border-l border-slate-700 pl-3">
              {renderSidebarItems(item.children)}
            </div>
          )}
        </div>
      );
    });

  return (
    <div className={`flex h-screen ${darkMode ? "dark" : ""}`}>
      {/* Sidebar */}
      <div
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-gradient-to-b from-slate-900 to-slate-800 text-white transition-transform duration-300 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } lg:static lg:translate-x-0 flex flex-col`}
      >
        <div className="flex items-center justify-between p-6 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center">
              <Zap className="w-6 h-6 text-white" />
            </div>
            <span className="font-bold text-lg">Sales2Signoff</span>
          </div>
          <button
            className="lg:hidden hover:bg-slate-700 p-1 rounded"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-4 space-y-2">
          {renderSidebarItems(nestedMenuItems)}
        </nav>
      </div>

      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-900">
        <header className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between px-6 py-3 shadow-sm">
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden p-2 hover:bg-slate-100 rounded"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              <Menu className="w-5 h-5 text-slate-700 dark:text-white" />
            </button>
            <img src={logo} alt="Logo" className="w-28 h-10" />
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={() => setOpenHelp(true)}
              className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 transition"
              title="Help & Support"
            >
              <HelpCircle className="w-5 h-5 text-slate-700" />
            </button>

            <div
              className="flex items-center gap-3 cursor-pointer bg-slate-100 dark:bg-slate-700 px-3 py-2 rounded-lg relative"
              onClick={() => setOpenProfile(!openProfile)}
            >
              <span className="text-sm font-medium text-slate-700 dark:text-white">
                {username}
              </span>
              <ChevronDown className="w-4 h-4 text-slate-600 dark:text-gray-300" />
            </div>

            {openProfile && (
              <div className="absolute right-0 top-16 mt-2 w-48 bg-white dark:bg-slate-800 shadow-md rounded-lg border border-slate-200 dark:border-slate-700 text-sm z-50">
                <ul>
                  <li
                    onClick={() => navigate("/change-password")}
                    className="flex items-center gap-2 px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <Lock className="w-4 h-4" /> Change Password
                  </li>
                  <li
                    onClick={handleLogout}
                    className="flex items-center gap-2 px-4 py-2 text-red-600 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" /> Logout
                  </li>
                </ul>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
        {/* Copyright Footer */}
        <footer className="border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-6 py-4">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <span>© {new Date().getFullYear()} Unlimited Innovations. All rights reserved.</span>
            </div>
            <div className="flex items-center gap-6 text-xs sm:text-sm">
              
              <span className="hidden sm:inline">
                Powered by <span className="font-semibold text-blue-600">Diligence Fabric</span>
              </span>
            </div>
          </div>
        </footer>
      </div>

      {/* Help Drawer Backdrop */}
      {openHelp && (
        <div
          className="fixed inset-0 bg-black/40 z-40"
          onClick={() => setOpenHelp(false)}
        />
      )}

      {/* Help & Support Drawer */}
      <div
        className={`fixed top-0 right-0 h-full w-[480px] bg-white dark:bg-slate-800 shadow-2xl border-l border-slate-200 dark:border-slate-700 z-50 transition-transform duration-300 ${
          openHelp ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <HelpCircle className="w-6 h-6 text-blue-600" /> Help & Support
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Submit an issue or get assistance
            </p>
          </div>
          <button
            onClick={() => setOpenHelp(false)}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg"
          >
            <X className="w-5 h-5 text-slate-600 dark:text-slate-400" />
          </button>
        </div>

        <div className="h-[calc(100%-88px)] overflow-y-auto px-6 py-6">
          <form onSubmit={handleHelpSubmit} className="space-y-8">
            {/* Your existing form fields (unchanged) */}
            <div>
              <label className="text-sm font-semibold mb-2 block text-slate-700 dark:text-slate-200">
                Ticket Title *
              </label>
              <input
                className="w-full px-4 py-3 rounded-xl bg-white/60 dark:bg-slate-900/40 border border-slate-300/60 dark:border-slate-600/50 shadow-sm focus:ring-2 focus:ring-blue-400/40 focus:border-blue-500 transition"
                value={issueName}
                required
                onChange={(e) => setIssueName(e.target.value)}
                placeholder="Brief title of the ticket"
              />
            </div>

            <div>
              <label className="text-sm font-semibold mb-2 block text-slate-700 dark:text-slate-200">
                Issue Details *
              </label>
              <textarea
                className="w-full px-4 py-3 rounded-xl bg-white/60 dark:bg-slate-900/40 border border-slate-300/60 dark:border-slate-600/50 shadow-sm focus:ring-2 focus:ring-blue-400/40 focus:border-blue-500 transition resize-none"
                rows={5}
                value={issueDescription}
                required
                onChange={(e) => setIssueDescription(e.target.value)}
                placeholder="Describe the issue in detail..."
              />
            </div>

            <div>
              <label className="text-sm font-semibold mb-2 block text-slate-700 dark:text-slate-200">Category *</label>
              <select
                className="w-full px-4 py-3 rounded-xl bg-white/60 dark:bg-slate-900/40 border border-slate-300/60 dark:border-slate-600/50 shadow-sm focus:ring-2 focus:ring-purple-400/40 focus:border-purple-500 transition"
                value={category}
                required
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">Select category</option>
                <option value="UI Issue">UI Issue</option>
                <option value="Bug">Bug</option>
                <option value="Data Issue">Data Issue</option>
                <option value="Performance">Performance</option>
                <option value="Feature Request">Feature Request</option>
              </select>
            </div>

            <div>
              <label className="text-sm font-semibold mb-2 block text-slate-700 dark:text-slate-200">Severity *</label>
              <select
                className="w-full px-4 py-3 rounded-xl bg-white/60 dark:bg-slate-900/40 border border-slate-300/60 dark:border-slate-600/50 shadow-sm focus:ring-2 focus:ring-red-400/40 focus:border-red-500 transition"
                value={severity}
                required
                onChange={(e) => setSeverity(e.target.value)}
              >
                <option value="">Select severity</option>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>

            <div>
              <label className="text-sm font-semibold mb-3 block text-slate-700 dark:text-slate-200">Screenshots (optional)</label>
              <label
                onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center gap-3 p-6 rounded-2xl cursor-pointer transition border-2 border-dashed shadow-lg backdrop-blur-md bg-white/30 dark:bg-slate-900/30 ${
                  dragActive ? "border-blue-500/60 bg-blue-100/20" : "border-slate-300/40 dark:border-slate-600/40"
                }`}
              >
                <ImageIcon className="w-10 h-10 text-slate-500 dark:text-slate-300" />
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  <span className="font-semibold">Click to upload</span> or drag files here
                </p>
                <input
                  type="file"
                  multiple
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => onFileUpload(e.target.files)}
                />
              </label>

              {files.length > 0 && (
                <div className="mt-4 space-y-3">
                  {files.map((file, index) => (
                    <div key={index} className="flex items-center gap-3 p-3 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-slate-300/40 dark:border-slate-600/40 shadow-sm backdrop-blur-md">
                      <div className="w-10 h-10 rounded bg-slate-100 dark:bg-slate-700 flex items-center justify-center">
                        {file.type.startsWith("image/") ? (
                          <ImageIcon className="w-5 h-5 text-blue-600" />
                        ) : (
                          <FileIcon className="w-5 h-5 text-slate-600 dark:text-slate-300" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate text-slate-800 dark:text-slate-200">{file.name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{(file.size / 1024).toFixed(1)} KB</p>
                      </div>
                      <button type="button" onClick={() => deleteFile(index)} className="text-slate-400 hover:text-red-600 transition">
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-semibold shadow-lg shadow-blue-500/20 transition transform hover:scale-[1.01] active:scale-[0.98]"
            >
              Submit Issue
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Main;
