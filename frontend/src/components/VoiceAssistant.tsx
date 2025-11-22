import type React from "react";
import { useState, useRef, useEffect } from "react";
import voiceService from "../services/voiceService";

import {
  Mic,
  MicOff,
  Send,
  Bot,
  User,
  MessageCircle,
  Volume2,
  VolumeX,
  Download,
  Copy,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";

interface Message {
  id: string;
  type: "user" | "assistant";
  content: string;
  timestamp: Date;
  results?: { headers: string[]; rows: any[][] };
  isLoading?: boolean;
}

let messageIdCounter = 0;
const generateId = () => `msg-${++messageIdCounter}-${Date.now()}`;

const renderContent = (text: string) => {
  return text.split("\n").map((line, i) => (
    <p key={i} className={i > 0 ? "mt-3" : ""}>
      {line.split("**").map((part, j) =>
        j % 2 === 1 ? (
          <strong key={j} className="font-semibold text-foreground">
            {part}
          </strong>
        ) : (
          part
        )
      )}
    </p>
  ));
};

export default function VoiceAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      type: "assistant",
      content:
        "Hi! I'm your AI data assistant 👋\n\nJust **speak or type** — ask about projects, sales, tasks, customers...\n\nTry saying: **'Show overdue projects'** or **'Top 5 deals this month'**",
      timestamp: new Date(),
    },
  ]);
  const [textInput, setTextInput] = useState("");
  const [serviceReady, setServiceReady] = useState(false);
  const [isSoundOn, setIsSoundOn] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isHolding, setIsHolding] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () =>
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  useEffect(() => scrollToBottom(), [messages]);

  useEffect(() => {
    const ta = textareaRef.current;
    if (ta) {
      ta.style.height = "auto";
      ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`;
    }
  }, [textInput]);

  useEffect(() => {
    const check = async () => setServiceReady(await voiceService.healthCheck());
    check();
    const interval = setInterval(check, 5000);
    return () => clearInterval(interval);
  }, []);

  const addMessage = (
    type: "user" | "assistant",
    content: string,
    data?: Partial<Message>
  ) => {
    setMessages((prev) => [
      ...prev,
      {
        id: generateId(),
        type,
        content,
        timestamp: new Date(),
        ...data,
      },
    ]);
  };

  const startRecording = async () => {
    try {
      setIsHolding(true);
      await voiceService.startRecording();
      setIsRecording(true);
    } catch {
      addMessage(
        "assistant",
        "⚠️ Microphone access denied. Please allow permissions and refresh."
      );
      setIsRecording(false);
      setIsHolding(false);
    }
  };

  const stopRecording = async () => {
    setIsHolding(false);
    if (!isRecording) return;
    setIsRecording(false);
    setIsProcessing(true);

    try {
      const blob = await voiceService.stopRecording();
      if (!blob || blob.size < 2000) {
        addMessage(
          "assistant",
          "I didn't hear anything. Try speaking louder! 🎙️"
        );
        return;
      }

      const loadingId = generateId();
      addMessage("assistant", "🎧 Listening & analyzing...", {
        id: loadingId,
        isLoading: true,
      });

      const result = await voiceService.processVoiceQuery(blob);

      setMessages((prev) => prev.filter((m) => m.id !== loadingId));

      if (result.error) {
        addMessage("assistant", `Sorry, ${result.error}`);
      } else {
        if (result.transcription) addMessage("user", result.transcription);
        addMessage(
          "assistant",
          result.summary_short || "Here's what I found:",
          {
            results: result.table
              ? { headers: result.table.headers, rows: result.table.rows }
              : undefined,
          }
        );
        if (isSoundOn && result.summary_short) {
          const utterance = new SpeechSynthesisUtterance(result.summary_short);
          utterance.rate = 0.95;
          speechSynthesis.speak(utterance);
        }
      }
    } catch (err) {
      addMessage(
        "assistant",
        "Backend not responding. Is python main.py running?"
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || isProcessing) return;

    const question = textInput.trim();
    addMessage("user", question);
    setTextInput("");
    setIsProcessing(true);

    try {
      const result = await voiceService.executeTextQuery(question);
      if (result.error) {
        addMessage("assistant", `Error: ${result.error}`);
      } else {
        addMessage("assistant", result.summary_short || "Done!", {
          results: result.table
            ? { headers: result.table.headers, rows: result.table.rows }
            : undefined,
        });
        if (isSoundOn && result.summary_short) {
          speechSynthesis.speak(
            new SpeechSynthesisUtterance(result.summary_short)
          );
        }
      }
    } catch {
      addMessage("assistant", "Cannot reach backend server.");
    } finally {
      setIsProcessing(false);
    }
  };

  const exportCSV = (msg: Message) => {
    if (!msg.results) return;
    const csv = [
      msg.results.headers.join(","),
      ...msg.results.rows.map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      ),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={` mb-6 fixed bottom-4 sm:bottom-12 right-4 sm:right-6 z-50 w-12 sm:w-14 h-12 sm:h-14 rounded-full shadow-2xl flex items-center justify-center transition-all duration-300 ease-out group
          ${
            isRecording
              ? "bg-red-500 animate-pulse ring-8 ring-red-200"
              : serviceReady
              ? "bg-gradient-to-br from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 hover:scale-110 hover:shadow-xl"
              : "bg-neutral-400 cursor-not-allowed"
          }
        `}
      >
        {isRecording ? (
          <Sparkles className="w-5 sm:w-6 h-5 sm:h-6 text-white animate-bounce" />
        ) : (
          <MessageCircle className="w-5 sm:w-6 h-5 sm:h-6 text-white" />
        )}
        <span className="absolute -bottom-11 left-1/2 -translate-x-1/2 text-xs font-medium text-neutral-600 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          {isOpen ? "Close" : "Open"}
        </span>
      </button>

      {isOpen && (
        <div
          className={`fixed inset-4 sm:inset-auto sm:bottom-24 sm:right-6 z-50 bg-white rounded-lg sm:rounded-xl shadow-2xl border border-slate-200 flex flex-col transition-all duration-300 ease-out
          ${
            isExpanded
              ? "sm:w-[900px] sm:h-[85vh] w-full h-[85vh]"
              : "sm:w-72 sm:h-[520px] w-full h-[520px]"
          }`}
        >
          <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-3 sm:px-4 py-2.5 sm:py-3 rounded-lg sm:rounded-t-xl flex justify-between items-center gap-2">
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <div className="w-8 sm:w-9 h-8 sm:h-9 rounded-full bg-white/15 flex items-center justify-center flex-shrink-0 backdrop-blur-sm border border-white/20">
                <Bot className="w-4 sm:w-5 h-4 sm:h-5 text-white" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-sm sm:text-base tracking-tight truncate">
                  Data Assistant
                </h3>
                <p className="text-xs opacity-90 font-medium flex items-center gap-1.5 whitespace-nowrap">
                  <span
                    className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                      serviceReady
                        ? "bg-green-300 animate-pulse"
                        : "bg-amber-300"
                    }`}
                  ></span>
                  <span className="text-xs">
                    {serviceReady ? "Ready" : "Connecting..."}
                  </span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 flex-shrink-0">
              <button
                onClick={() => setIsSoundOn(!isSoundOn)}
                className="p-1 sm:p-1.5 hover:bg-white/20 rounded-md transition-colors duration-200"
                aria-label="Toggle sound"
              >
                {isSoundOn ? (
                  <Volume2 className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
                ) : (
                  <VolumeX className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
                )}
              </button>
              <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="hidden sm:block text-xs px-2 py-0.5 bg-white/20 hover:bg-white/30 rounded-md transition-colors duration-200 font-medium"
              >
                {isExpanded ? "Compact" : "Expand"}
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1 sm:p-1.5 hover:bg-white/20 rounded-md transition-colors duration-200"
                aria-label="Close"
              >
                <X className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-3 sm:px-4 py-3 space-y-2.5 bg-white">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start gap-1.5 sm:gap-2 ${
                  msg.type === "user" ? "flex-row-reverse" : ""
                }`}
              >
                {msg.type === "assistant" && (
                  <div className="w-6 sm:w-7 h-6 sm:h-7 rounded-full bg-gradient-to-br from-blue-600 to-blue-700 flex items-center justify-center shadow-md flex-shrink-0">
                    <Bot className="w-3.5 sm:w-4 h-3.5 sm:h-4 text-white" />
                  </div>
                )}

                <div
                  className={`relative max-w-[85%] sm:max-w-[82%] rounded-md px-3 sm:px-4 py-2 shadow-sm group text-xs sm:text-sm
                  ${
                    msg.type === "user"
                      ? "bg-blue-600 text-white rounded-br-none"
                      : "bg-slate-100 border border-slate-200 text-slate-900 rounded-bl-none"
                  }
                `}
                >
                  <div className="leading-tight">
                    {renderContent(msg.content)}
                  </div>

                  {msg.isLoading && (
                    <div className="flex gap-1.5 mt-1.5 pt-1.5 border-t border-current/10">
                      <Loader2 className="w-2.5 sm:w-3 h-2.5 sm:h-3 animate-spin text-blue-600 flex-shrink-0" />
                      <span className="text-xs opacity-70">Processing...</span>
                    </div>
                  )}

                  {msg.results && msg.results.rows.length > 0 && (
                    <div className="mt-2 -mx-3 sm:-mx-4">
                      <div className="flex justify-between items-center px-3 sm:px-4 py-1.5 bg-slate-50 border-y border-slate-200 text-xs font-semibold text-slate-600 sticky top-0 z-10 gap-1">
                        <span className="truncate text-xs">
                          {msg.results.rows.length} rows
                        </span>
                        <button
                          onClick={() => exportCSV(msg)}
                          className="flex items-center gap-0.5 text-blue-600 hover:text-blue-700 transition-colors flex-shrink-0"
                          aria-label="Export CSV"
                        >
                          <Download className="w-2.5 sm:w-3 h-2.5 sm:h-3" />
                          <span className="hidden sm:inline text-xs">CSV</span>
                        </button>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead className="bg-slate-50 border-b border-slate-200">
                            <tr>
                              {msg.results.headers.map((h) => (
                                <th
                                  key={h}
                                  className="px-2 sm:px-3 py-1.5 text-left font-semibold text-slate-700 capitalize whitespace-nowrap text-xs"
                                >
                                  {h.replace(/_/g, " ")}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {msg.results.rows
                              .slice(0, isExpanded ? 100 : 8)
                              .map((row, i) => {
                                const rowData = Array.isArray(row)
                                  ? row
                                  : Object.values(row);
                                return (
                                  <tr
                                    key={i}
                                    className={`border-b border-slate-200 text-xs ${
                                      i % 2 === 0 ? "bg-white" : "bg-slate-50"
                                    } hover:bg-blue-50 transition-colors`}
                                  >
                                    {rowData.map((cell, j) => (
                                      <td
                                        key={j}
                                        className="px-2 sm:px-3 py-1 max-w-xs truncate text-slate-700 text-xs"
                                        title={String(cell ?? "")}
                                      >
                                        {cell == null || cell === ""
                                          ? "—"
                                          : String(cell)}
                                      </td>
                                    ))}
                                  </tr>
                                );
                              })}
                          </tbody>
                        </table>
                      </div>
                      {msg.results.rows.length > (isExpanded ? 100 : 8) && (
                        <div className="px-3 sm:px-4 py-1 bg-slate-50 text-center text-xs text-slate-600 border-t border-slate-200">
                          +{msg.results.rows.length - (isExpanded ? 100 : 8)}{" "}
                          more
                        </div>
                      )}
                    </div>
                  )}

                  <div
                    className={`text-xs mt-1.5 font-medium ${
                      msg.type === "user" ? "text-white/70" : "text-slate-500"
                    }`}
                  >
                    {msg.timestamp.toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>

                  {msg.type === "assistant" && (
                    <button
                      onClick={() => navigator.clipboard.writeText(msg.content)}
                      className="absolute -right-7 sm:-right-8 top-1 opacity-0 group-hover:opacity-100 transition-opacity p-1 bg-white border border-slate-200 rounded-md shadow hover:bg-slate-50"
                      aria-label="Copy"
                    >
                      <Copy className="w-2.5 sm:w-3 h-2.5 sm:h-3 text-slate-600" />
                    </button>
                  )}
                </div>

                {msg.type === "user" && (
                  <div className="w-6 sm:w-7 h-6 sm:h-7 rounded-full bg-gradient-to-br from-neutral-700 to-neutral-800 flex items-center justify-center shadow-md flex-shrink-0">
                    <User className="w-3.5 sm:w-4 h-3.5 sm:h-4 text-white" />
                  </div>
                )}
              </div>
            ))}

            {isProcessing && (
              <div className="flex justify-center py-2.5">
                <div className="flex items-center gap-1.5 text-slate-600">
                  <Loader2 className="w-3 sm:w-3.5 h-3 sm:h-3.5 animate-spin text-blue-600 flex-shrink-0" />
                  <span className="text-xs font-medium">Processing...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={handleTextSubmit}
            className="border-t border-slate-200 bg-white px-3 sm:px-4 py-2.5 sm:py-3"
          >
            <div className="flex gap-1.5 sm:gap-2 items-end">
              <div className="flex-1 relative">
                <textarea
                  ref={textareaRef}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder={
                    isRecording ? "Recording..." : "Ask about your data..."
                  }
                  className="w-full px-3 sm:px-4 py-1.5 sm:py-2 pr-10 sm:pr-11 bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none text-xs sm:text-sm text-slate-900 placeholder-slate-500 transition-all"
                  rows={1}
                  disabled={isProcessing}
                  onKeyDown={(e) =>
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !isRecording &&
                    handleTextSubmit(e)
                  }
                />
                <div className="absolute right-1 sm:right-1.5 top-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none">
                  <button
                    type="button"
                    onMouseDown={startRecording}
                    onMouseUp={stopRecording}
                    onTouchStart={startRecording}
                    onTouchEnd={stopRecording}
                    disabled={isProcessing}
                    className={`w-7 sm:w-8 h-7 sm:h-8 rounded-md flex items-center justify-center transition-all pointer-events-auto text-xs
                      ${
                        isHolding
                          ? "bg-red-500 text-white animate-pulse ring-3 ring-red-200 scale-110"
                          : "bg-blue-600 text-white hover:bg-blue-700 shadow-md"
                      }
                    `}
                    aria-label="Voice input"
                  >
                    {isHolding ? (
                      <MicOff className="w-3.5 sm:w-4 h-3.5 sm:w-4" />
                    ) : (
                      <Mic className="w-3.5 sm:w-4 h-3.5 sm:w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={!textInput.trim() || isProcessing || isRecording}
                className={`w-8 sm:w-9 h-8 sm:h-9 rounded-md flex items-center justify-center transition-all shadow-md font-medium flex-shrink-0
                  ${
                    textInput.trim() && !isRecording && !isProcessing
                      ? "bg-blue-600 text-white hover:bg-blue-700 hover:shadow-lg"
                      : "bg-slate-200 text-slate-400 cursor-not-allowed"
                  }
                `}
                aria-label="Send"
              >
                <Send className="w-3.5 sm:w-4 h-3.5 sm:w-4" />
              </button>
            </div>

            <p className="text-center text-xs text-slate-600 mt-1.5 font-medium leading-tight">
              {isRecording ? <>🔴 Recording</> : <>Hold mic • Enter to send</>}
            </p>
          </form>
        </div>
      )}
    </>
  );
}
