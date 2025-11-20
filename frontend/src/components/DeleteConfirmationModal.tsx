import React from "react";
import { X, AlertTriangle } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

interface Milestone {
  id: string;
  name: string;
  description?: string;
}

interface Stage {
  id: string;
  name: string;
  remarks?: string;
}

interface Props {
  isOpen: boolean;
  type: "milestone" | "stage";
  item: Milestone | Stage | null;
  onClose: () => void;
  onConfirm: () => void;
}

const DeleteConfirmationModal: React.FC<Props> = ({
  isOpen,
  type,
  item,
  onClose,
  onConfirm,
}) => {
  if (!item) return null;

  const isMilestone = type === "milestone";
  const title = isMilestone ? "Delete Milestone" : "Delete Stage";
  const warningText = isMilestone 
    ? "Are you sure you want to delete this milestone?"
    : "Are you sure you want to delete this stage? All milestones within this stage will also be deleted.";

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 px-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          {/* MODAL CARD */}
          <motion.div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* HEADER */}
            <div className="bg-gradient-to-r from-red-50 to-orange-50 px-6 py-5 relative border-b border-red-100">
              <button
                onClick={onClose}
                className="absolute top-4 right-4 p-2 rounded-full hover:bg-white/70 text-slate-600 hover:text-slate-900 transition-all"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shadow-lg">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {title}
                  </h2>
                  <p className="text-sm text-slate-600 mt-0.5">
                    This action cannot be undone
                  </p>
                </div>
              </div>
            </div>

            {/* CONTENT */}
            <div className="px-6 py-6">
              <p className="text-slate-700 mb-4">
                {warningText}
              </p>
              
              <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                <p className="font-semibold text-slate-900 mb-1">
                  {item.name}
                </p>
                {isMilestone && (item as Milestone).description && (
                  <p className="text-sm text-slate-600">
                    {(item as Milestone).description}
                  </p>
                )}
                {!isMilestone && (item as Stage).remarks && (
                  <p className="text-sm text-slate-600">
                    {(item as Stage).remarks}
                  </p>
                )}
              </div>

              {!isMilestone && (
                <div className="mt-4 p-3 bg-orange-50 border border-orange-200 rounded-lg">
                  <p className="text-sm text-orange-800 font-medium">
                    ⚠️ Warning: Deleting this stage will also remove all associated milestones and tasks.
                  </p>
                </div>
              )}
            </div>

            {/* FOOTER */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-3">
              <button
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-white border-2 border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 transition-all"
              >
                Cancel
              </button>

              <button
                onClick={() => {
                  onConfirm();
                  onClose();
                }}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white font-semibold shadow-lg transition-all"
              >
                {isMilestone ? "Delete Milestone" : "Delete Stage"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default DeleteConfirmationModal;