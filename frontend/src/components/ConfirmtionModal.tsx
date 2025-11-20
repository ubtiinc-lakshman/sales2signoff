// components/ConfirmationModal.tsx
import React, { useState } from "react";
import { X } from "lucide-react";

interface Props {
  isOpen: boolean;
  title?: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => Promise<void> | void;
  onCancel: () => void;
  onSuccess?: () => Promise<void> | void;
}

const ConfirmationModal: React.FC<Props> = ({
  isOpen,
  title = "Are you sure?",
  message = "This action cannot be undone.",
  confirmText = "Yes, confirm",
  cancelText = "Cancel",
  onConfirm,
  onCancel,
  onSuccess,
}) => {
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    setLoading(true);
    try {
      await onConfirm();
      if (onSuccess) await onSuccess();
    } catch (err) {
      console.error("Confirmation action failed", err);
      // leave error handling to caller (toast, alert)
    } finally {
      setLoading(false);
      onCancel();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div
        className="absolute inset-0 bg-black/40"
        onClick={() => { if (!loading) onCancel(); }}
      />
      <div className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b flex items-start gap-3">
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
            <p className="text-sm text-slate-500 mt-1">{message}</p>
          </div>
          <button
            onClick={() => { if (!loading) onCancel(); }}
            className="text-slate-400 hover:text-slate-700"
            aria-label="Close"
            disabled={loading}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-4 flex justify-end gap-3 bg-slate-50">
          <button
            onClick={() => { if (!loading) onCancel(); }}
            className="px-4 py-2 rounded-xl bg-white border text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            disabled={loading}
          >
            {cancelText}
          </button>
          <button
            onClick={handleConfirm}
            className="px-4 py-2 rounded-xl bg-green-600 text-white hover:bg-green-700 disabled:opacity-60"
            disabled={loading}
          >
            {loading ? "Processing…" : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmationModal;
