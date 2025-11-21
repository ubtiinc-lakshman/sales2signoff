import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  User2,
  Tag,
  Image as ImageIcon,
  X,
  ChevronLeft,
  ChevronRight,
  Ticket,
  Users,
  MessageSquare,
} from "lucide-react";
import { getApiBase } from "../../config/api-helper";


const API_BASE = getApiBase();
interface TicketType {
  id: number;
  issue_name: string;
  issue_description: string;
  category: string;
  severity: string;
  status: string;
  assigned_to: string;
  customer_name: string;
  created_at: string;
  closed_at?: string | null;
  attachments: string | null;
  user_id?: string | null;
}
 
const TicketList = () => {
  const navigate = useNavigate();
  const [tickets, setTickets] = useState<TicketType[]>([]);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState("");
  const [userId, setUserId] = useState("");
 
  const [filters, setFilters] = useState({
    customer: "",
    dateFrom: "",
    dateTo: "",
    status: "All",
  });
 
  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalImages, setModalImages] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
 
  // Open modal with images
  const openModal = (files: string[]) => {
    setModalImages(files);
    setCurrentIndex(0);
    setModalOpen(true);
  };
 
  // Modal navigation
  const nextImage = () => {
    setCurrentIndex((i) => (i + 1 >= modalImages.length ? 0 : i + 1));
  };
 
  const prevImage = () => {
    setCurrentIndex((i) => (i - 1 < 0 ? modalImages.length - 1 : i - 1));
  };
 
  // Get user info from localStorage
  useEffect(() => {
    const userData = JSON.parse(localStorage.getItem("userData") || "{}");
    setUserId(userData.UserID || userData.userId || userData.id || "");
    const roleName = userData.RoleName || userData.role || "";
    setUserRole(roleName.toLowerCase());
  }, []);
 
  const fetchTickets = async () => {
    setLoading(true);
    const keys = ["userData", "userInfo", "currentUser", "authUser"];
    let userData: any = {};
 
    for (const key of keys) {
      const item = localStorage.getItem(key);
      if (item) {
        try {
          userData = JSON.parse(item);
          break;
        } catch {}
      }
    }
 
    const email = userData.EmailAddress?.toLowerCase().trim();
 
    if (!email || !email.includes("@")) {
      alert("Login failed: No email found. Please re-login.");
      setLoading(false);
      return;
    }
 
    const role = (userData.Roles || userData.RoleName || "").toLowerCase();
    setUserRole(role.includes("admin") ? "admin" : "user");
 
    try {
      const response = await fetch(`${API_BASE}/tickets/`, {
        headers: {
          Authorization: email,
          "Content-Type": "application/json",
        },
      });
 
      if (!response.ok) throw new Error(await response.text() || "Access denied");
 
      const data = await response.json();
      setTickets(data);
    } catch (err: any) {
      console.error("Error:", err);
      alert("Failed: " + err.message);
    } finally {
      setLoading(false);
    }
  };
 
  // Auto-refresh
  useEffect(() => {
    const refreshTickets = () => fetchTickets();
    window.addEventListener("ticket-created", refreshTickets);
    window.addEventListener("focus", refreshTickets);
    fetchTickets();
 
    return () => {
      window.removeEventListener("ticket-created", refreshTickets);
      window.removeEventListener("focus", refreshTickets);
    };
  }, []);
 
  const clearFilters = () => {
    setFilters({
      customer: "",
      dateFrom: "",
      dateTo: "",
      status: "All",
    });
  };
 
  const openChat = (ticketId: number) => {
    navigate(`/tickets/${ticketId}`);
  };
 
  // PERFECTLY WORKING FILTER (like your Projects page)
  const filteredTickets = useMemo(() => {
    return tickets.filter((ticket) => {
      // Customer filter
      const customerMatch = !filters.customer ||
        ticket.customer_name.toLowerCase().includes(filters.customer.toLowerCase());
 
      // Status filter (only All, Open, Closed)
      const statusMatch = filters.status === "All" || ticket.status === filters.status;
 
      // Created From (dateFrom)
      let createdMatch = true;
      if (filters.dateFrom) {
        const filterDate = new Date(filters.dateFrom);
        filterDate.setHours(0, 0, 0, 0);
        const createdDate = new Date(ticket.created_at);
        createdDate.setHours(0, 0, 0, 0);
        createdMatch = createdDate >= filterDate;
      }
 
      // Closed Until (dateTo) → checks closed_at first, falls back to created_at
      let closedMatch = true;
      if (filters.dateTo) {
        const filterDate = new Date(filters.dateTo);
        filterDate.setHours(23, 59, 59, 999);
 
        const relevantDate = ticket.closed_at
          ? new Date(ticket.closed_at)
          : new Date(ticket.created_at);
 
        closedMatch = relevantDate <= filterDate;
      }
 
      return customerMatch && statusMatch && createdMatch && closedMatch;
    });
  }, [tickets, filters]);
 
  return (
    <div>
      <h1 className="text-3xl font-bold text-slate-900 mb-1">Support Tickets</h1>
      <p className="text-slate-600 text-sm mb-6">
        Manage and respond to customer support requests
        {userRole !== "admin" && userRole !== "administrator" && (
          <span className="ml-2 text-blue-600">(Showing only your tickets)</span>
        )}
      </p>
 
      {/* Filters */}
      <div className="bg-white p-6 border rounded-xl shadow-sm mb-5">
        <div className="grid grid-cols-12 gap-4">
          {/* Customer */}
          <div className="col-span-3">
            <label className="text-xs font-medium text-slate-600">Customer</label>
            <input
              type="text"
              value={filters.customer}
              onChange={(e) => setFilters({ ...filters, customer: e.target.value })}
              className="mt-1 px-3 py-2 w-full rounded-lg border"
              placeholder="Search customer..."
            />
          </div>
 
          {/* Created From */}
          <div className="col-span-3">
            <label className="text-xs font-medium text-slate-600">Created From</label>
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
              className="mt-1 px-3 py-2 w-full rounded-lg border"
            />
          </div>
 
          {/* Closed Until */}
          <div className="col-span-3">
            <label className="text-xs font-medium text-slate-600">Closed Until</label>
            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
              className="mt-1 px-3 py-2 w-full rounded-lg border"
            />
          </div>
 
          {/* Status - Only All, Open, Closed */}
          <div className="col-span-2">
            <label className="text-xs font-medium text-slate-600">Status</label>
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="mt-1 px-3 py-2 w-full rounded-lg border"
            >
              <option>All</option>
              <option>Open</option>
              <option>Closed</option>
            </select>
          </div>
 
          {/* Clear */}
          <div className="col-span-1 flex items-end justify-end">
            <button
              onClick={clearFilters}
              className="px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 text-sm"
            >
              Clear
            </button>
          </div>
        </div>
      </div>
 
      {/* Table */}
      <div className="bg-white rounded-xl border shadow">
        <div className="px-6 py-3 border-b bg-slate-50">
          <div className="grid grid-cols-12 gap-3 text-xs font-bold text-slate-600">
            <div className="col-span-2 flex items-center gap-2"><Ticket size={14} /> Issue</div>
            <div className="col-span-2 flex items-center gap-2"><Users size={14} /> Customer</div>
            <div className="col-span-2">Assigned</div>
            <div className="col-span-1">Priority</div>
            <div className="col-span-2 flex items-center gap-2"><Tag size={14} /> Category</div>
            <div className="col-span-1">Status</div>
            <div className="col-span-1 text-center">Attachments</div>
            <div className="col-span-1 text-center">Chat</div>
          </div>
        </div>
 
        <div className="divide-y">
          {loading ? (
            <div className="px-6 py-8 text-center text-slate-500">Loading tickets...</div>
          ) : filteredTickets.length === 0 ? (
            <div className="px-6 py-8 text-center text-slate-500">No tickets found</div>
          ) : (
            filteredTickets.map((ticket) => {
              const attach = ticket.attachments ? JSON.parse(ticket.attachments) : [];
 
              return (
                <div key={ticket.id} className="px-6 py-3 hover:bg-slate-50 transition">
                  <div className="grid grid-cols-12 gap-3 items-center">
                    <div className="col-span-2 flex items-center gap-2">
                      <Ticket size={16} className="text-blue-600 flex-shrink-0" />
                      <span className="font-semibold text-slate-800 truncate">{ticket.issue_name}</span>
                    </div>
 
                    <div className="col-span-2 flex items-center gap-2">
                      <User2 size={16} className="text-indigo-600 flex-shrink-0" />
                      <span className="text-slate-700 truncate">{ticket.customer_name}</span>
                    </div>
 
                    <div className="col-span-2 text-blue-700 truncate">{ticket.assigned_to}</div>
 
                    <div className="col-span-1">
                      <span className={`px-2 py-1 text-xs rounded font-medium ${
                        ticket.severity === "Critical" ? "bg-red-100 text-red-700" :
                        ticket.severity === "High" ? "bg-orange-100 text-orange-700" :
                        ticket.severity === "Medium" ? "bg-yellow-100 text-yellow-700" :
                        "bg-green-100 text-green-700"
                      }`}>
                        {ticket.severity}
                      </span>
                    </div>
 
                    <div className="col-span-2 flex items-center gap-2 truncate">
                      <Tag size={14} className="text-gray-400 flex-shrink-0" />
                      <span className="text-slate-600">{ticket.category}</span>
                    </div>
 
                    <div className="col-span-1">
                      <span className={`px-2 py-1 text-xs rounded font-medium ${
                        ticket.status === "Open" ? "bg-blue-100 text-blue-700" :
                        "bg-gray-100 text-gray-700"
                      }`}>
                        {ticket.status}
                      </span>
                    </div>
 
                    <div className="col-span-1 text-center">
                      {attach.length > 0 ? (
                        <button onClick={() => openModal(attach)} className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800">
                          <ImageIcon size={18} />
                          <span className="font-medium">{attach.length}</span>
                        </button>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </div>
 
                    <div className="col-span-1 text-center">
                      <button
                        onClick={() => openChat(ticket.id)}
                        className="p-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition shadow-sm"
                        title="Open Chat"
                      >
                        <MessageSquare size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
 
      {/* MODAL - unchanged */}
      {modalOpen && modalImages.length > 0 && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 backdrop-blur-sm" onClick={() => setModalOpen(false)}>
          <div className="relative bg-white rounded-2xl shadow-2xl max-w-5xl w-full mx-4 overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b bg-slate-50">
              <div className="flex items-center gap-3">
                <div className="bg-blue-100 p-2 rounded-lg"><ImageIcon size={20} className="text-blue-600" /></div>
                <div>
                  <h3 className="font-semibold text-slate-900">Attachment Preview</h3>
                  <p className="text-xs text-slate-500">{currentIndex + 1} of {modalImages.length}</p>
                </div>
              </div>
              <button className="p-2 hover:bg-slate-200 rounded-lg" onClick={() => setModalOpen(false)}>
                <X size={20} className="text-slate-600" />
              </button>
            </div>
 
            <div className="relative bg-slate-100">
              <div className="flex items-center justify-center min-h-[500px] max-h-[70vh] p-6">
                {modalImages[currentIndex].endsWith(".pdf") ? (
                  <iframe src={API_BASE + modalImages[currentIndex]} className="w-full h-[600px] rounded-lg border-2 border-slate-300 bg-white shadow-inner"></iframe>
                ) : (
                  <img src={API_BASE + modalImages[currentIndex]} className="max-h-[65vh] max-w-full object-contain rounded-lg shadow-lg" alt="Attachment" />
                )}
              </div>
 
              {modalImages.length > 1 && (
                <>
                  <button className="absolute left-4 top-1/2 -translate-y-1/2 bg-white hover:bg-slate-50 p-3 rounded-full shadow-lg border border-slate-200" onClick={prevImage}>
                    <ChevronLeft size={24} className="text-slate-700" />
                  </button>
                  <button className="absolute right-4 top-1/2 -translate-y-1/2 bg-white hover:bg-slate-50 p-3 rounded-full shadow-lg border border-slate-200" onClick={nextImage}>
                    <ChevronRight size={24} className="text-slate-700" />
                  </button>
                </>
              )}
            </div>
 
            <div className="px-6 py-4 bg-slate-50 border-t flex items-center justify-between">
              <div className="text-sm text-slate-600">
                {modalImages[currentIndex].endsWith(".pdf") ? "PDF Document" : "Image"}
              </div>
              <a href={API_BASE + modalImages[currentIndex]} target="_blank" rel="noopener noreferrer"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition">
                Open in New Tab
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
 
export default TicketList;