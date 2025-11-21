import React, { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Send,
  User,
  MessageSquare,
} from "lucide-react";
import Swal from "sweetalert2";
import { Toast } from "../../components/Toast";
import { getApiBase } from "../../config/api-helper";
 
/* ================= INTERFACES ================= */
 
interface Message {
  id: number;
  author_name: string;
  role: string;
  message: string;
  created_at: string;
  is_private: boolean;
  attachments?: string | null;
}
 
interface Ticket {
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
  attachments?: string | null;
  messages?: Message[];
}
 
/* ================= COMPONENT ================= */

const API_BASE = getApiBase()
const TicketView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);
 
  /* ================= GET USER FROM LOCAL STORAGE ================= */
 
  const getUserData = () => {
    const keys = ["userData", "userInfo", "currentUser", "authUser"];
    for (const key of keys) {
      const data = localStorage.getItem(key);
      if (data) {
        try {
          const parsed = JSON.parse(data);
          const email = parsed.EmailAddress || parsed.email || parsed.Email;
          const name =
            parsed.Name ||
            parsed.name ||
            parsed.FullName ||
            parsed.fullName ||
            parsed.username ||
            parsed.Username;
 
          if (email) {
            return {
              email: email.toLowerCase().trim(),
              name: name || email.split("@")[0],
            };
          }
        } catch {}
      }
    }
    return null;
  };
 
  const userData = getUserData();
 
  /* ================= FETCH TICKET ================= */
 
  useEffect(() => {
    if (!userData) {
      Toast.fire({
        icon: "error",
        title: "You are not logged in",
      });
      navigate("/tickets");
      return;
    }
 
    const fetchTicket = async () => {
      try {
        setError(null);
 
        const response = await fetch(`${API_BASE}/tickets/${id}`, {
          method: "GET",
          headers: {
            Authorization: userData.email,
            "Content-Type": "application/json",
          },
        });
 
        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`Failed to load ticket: ${response.status} - ${errorText}`);
        }
 
        const data = await response.json();
        setTicket(data);
      } catch (err: any) {
        console.error(err);
        setError(err.message);
        Toast.fire({
          icon: "error",
          title: "Failed to load ticket",
          text: err.message,
        });
      } finally {
        setLoading(false);
      }
    };
 
    fetchTicket();
  }, [id, navigate]);
 
  /* ================= SEND MESSAGE ================= */
 
  const handleSend = async () => {
    if (!userData)
      return Toast.fire({ icon: "error", title: "Not logged in" });
 
    const content = editorRef.current?.innerText?.trim();
 
    if (!content)
      return Toast.fire({
        icon: "warning",
        title: "Reply cannot be empty",
      });
 
    const formData = new FormData();
    formData.append("author_name", userData.name);
    formData.append("role", "Admin");
    formData.append("message", content);
    formData.append("is_private", "false");
 
    try {
      const msgRes = await fetch(`${API_BASE}/ticket-messages/${id}`, {
        method: "POST",
        headers: {
          Authorization: userData.email,
        },
        body: formData,
      });
 
      if (!msgRes.ok) throw new Error(await msgRes.text());
 
      await fetch(`${API_BASE}/notify-reply/${id}`, {
        method: "POST",
        headers: { Authorization: userData.email },
      });
 
      const res = await fetch(`${API_BASE}/tickets/${id}`, {
        headers: { Authorization: userData.email },
      });
 
      if (res.ok) {
        const data = await res.json();
        setTicket(data);
      }
 
      if (editorRef.current) editorRef.current.innerHTML = "";
 
      Toast.fire({
        icon: "success",
        title: "Reply sent & email notified!",
      });
    } catch (err: any) {
      console.error(err);
      Toast.fire({
        icon: "error",
        title: "Failed to send reply",
        text: err.message,
      });
    }
  };
 
  /* ================= CLOSE TICKET ================= */
 
  const handleCloseTicket = async () => {
    if (!userData)
      return Toast.fire({ icon: "error", title: "Not logged in" });
 
    const confirm = await Swal.fire({
      title: "Close Ticket?",
      text: "This will notify the customer",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#64748b",
      confirmButtonText: "Yes, Close it",
    });
 
    if (!confirm.isConfirmed) return;
 
    try {
      const res = await fetch(`${API_BASE}/tickets/${id}/status`, {
        method: "PATCH",
        headers: {
          Authorization: userData.email,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: "Closed" }),
      });
 
      if (!res.ok) throw new Error(await res.text());
 
      await fetch(`${API_BASE}/notify-closed/${id}`, {
        method: "POST",
        headers: { Authorization: userData.email },
      });
 
      Toast.fire({
        icon: "success",
        title: "Ticket closed & customer notified!",
      });
 
      navigate("/tickets");
    } catch (err: any) {
      console.error(err);
      Toast.fire({
        icon: "error",
        title: "Error closing ticket",
        text: err.message,
      });
    }
  };
 
  /* ================= DATE FORMAT ================= */
 
  const formatTimestamp = (ts: string) =>
    new Date(ts).toLocaleString("en-US", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
 
  /* ================= UI ================= */
 
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-slate-600">Loading ticket...</p>
        </div>
      </div>
    );
  }
 
  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="bg-red-100 border border-red-400 text-red-700 px-6 py-4 rounded-lg">
            <h2 className="text-xl font-bold mb-2">Error Loading Ticket</h2>
            <p className="mb-4">{error}</p>
            <button
              onClick={() => navigate("/tickets")}
              className="px-6 py-2 bg-red-600 text-white rounded-lg font-semibold"
            >
              Back to Tickets
            </button>
          </div>
        </div>
      </div>
    );
  }
 
  if (!ticket) return null;
 
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-6xl mx-auto">
 
        {/* ==================== TICKET HEADER ==================== */}
 
        <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl shadow-lg border border-blue-100 p-8 mb-8">
          <div className="flex items-start gap-6">
            <div className="flex-shrink-0">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-md">
                <MessageSquare className="text-white" size={32} />
              </div>
            </div>
 
            <div className="flex-1">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h1 className="text-3xl font-bold text-slate-800 mb-2">
                    {ticket.issue_name}
                  </h1>
                  <p className="text-slate-600 text-base leading-relaxed">
                    {ticket.issue_description}
                  </p>
                </div>
                <span
                  className={`px-4 py-2 rounded-lg font-semibold text-sm shadow-sm ${
                    ticket.status === "Closed"
                      ? "bg-slate-500 text-white"
                      : "bg-green-500 text-white"
                  }`}
                >
                  {ticket.status}
                </span>
              </div>
            </div>
          </div>
        </div>
 
        {/* ==================== MESSAGES ==================== */}
 
        <div className="mb-8">
          {ticket.messages?.length ? (
            ticket.messages.map((message, index) => (
              <div key={message.id} className="flex gap-4 relative mb-6">
                <div className="flex-1 bg-white p-6 rounded-lg shadow">
                  <h4 className="font-semibold text-blue-600 mb-1">
                    {message.author_name}
                  </h4>
                  <p className="text-slate-700">{message.message}</p>
                  <p className="text-right text-xs text-slate-400 mt-2">
                    {formatTimestamp(message.created_at)}
                  </p>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center text-slate-500">No messages yet</div>
          )}
        </div>
 
        {/* ==================== RESPONSE ==================== */}
 
        {ticket.status !== "Closed" && (
          <div className="bg-white p-6 rounded-lg shadow mb-10">
            <div
              ref={editorRef}
              contentEditable
              className="border rounded-lg min-h-[150px] p-4"
            ></div>
 
            <div className="flex justify-between mt-4">
              <button
                onClick={handleCloseTicket}
                className="bg-red-600 text-white px-6 py-2 rounded-lg"
              >
                Close Ticket
              </button>
 
              <button
                onClick={handleSend}
                className="bg-green-600 text-white px-6 py-2 rounded-lg flex items-center gap-2"
              >
                <Send size={16} />
                Send
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
 
export default TicketView;