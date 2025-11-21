import React, { useState, useEffect } from "react";
import {
  X,
  FileText,
  Workflow,
  CalendarDays,
  CreditCard,
  ClipboardCheck,
  ChevronDown,
  User,
  Briefcase,
  ClipboardList,
} from "lucide-react";
import axios from "axios";
import { getApiBase } from "../config/api-helper";

// MOVE API_BASE TO TOP
const API_BASE = getApiBase();

// Constants
const CURRENCIES = ["INR", "USD", "EUR"];
const BILLING_TYPES = ["Fixed Cost", "Time & Material", "Non-Billable"];
const PRIORITIES = ["High", "Medium", "Low"];
const STATUS = ["Not Started", "In Progress", "Completed", "On Hold", "Closed"];
const DEPARTMENTS = ["IT", "Design", "Marketing", "Sales", "Operations"];
const PROJECT_TYPES = ["Project", "Resource"];

const initialFormData = {
  name: "",
  clientName: "",
  manager: "",
  presalesMode: "",
  projectMode: "",
  projectType: "",
  description: "",
  priority: "",
  department: "",
  status: "",
  startDate: "",
  endDate: "",
  actualEndDate: "",
  
  estimatedHours: null,
  actualHours: null,
  estimatedCost: null,

  billingType: "",
  currency: "",
  proposal: "",
};

export default function ProjectModal({
  isOpen,
  onClose,
  project,
  isViewMode = false,
  forceStep5 = false,
  onSave,
}: any) {
  const [step, setStep] = useState(1);
  const totalSteps = 5;

  // Real managers from backend
  const [projectManagers, setProjectManagers] = useState<any[]>([]);
  const [loadingManagers, setLoadingManagers] = useState(false);

  const [formData, setFormData] = useState<any>(initialFormData);
  const [errors, setErrors] = useState<any>({});

  // Fetch managers when modal opens
  useEffect(() => {
    if (!isOpen) return;

    const fetchManagers = async () => {
      setLoadingManagers(true);
      try {
        const res = await axios.get(`${API_BASE}/users/managers`);
        setProjectManagers(res.data);
      } catch (err) {
        console.error("Failed to load managers:", err);
        setProjectManagers([]);
      } finally {
        setLoadingManagers(false);
      }
    };

    fetchManagers();
  }, [isOpen]);

  // Reset form when opening/editing
  useEffect(() => {
    if (isOpen) {
      if (project) {
        setFormData({
          ...initialFormData,
          ...project,
          estimatedHours: project.estimatedHours ?? null,
          actualHours: project.actualHours ?? null,
          estimatedCost: project.estimatedCost ?? null,
        });
      } else {
        setFormData(initialFormData);
      }
      setStep(isViewMode && forceStep5 ? 5 : 1);
      setErrors({});
    }
  }, [isOpen, project, isViewMode, forceStep5]);

  const handleChange = (e: any) => {
    const { name, value } = e.target;
    setFormData((prev: any) => ({ ...prev, [name]: value }));
  };

  const handleNext = () => setStep((p) => Math.min(p + 1, totalSteps));
  const handlePrev = () => setStep((p) => Math.max(p - 1, 1));

  const validateForm = () => {
    const newErrors: any = {};
    if (!formData.name.trim()) newErrors.name = "Project name is required";
    if (!formData.clientName.trim()) newErrors.clientName = "Client name is required";
    if (!formData.manager.trim()) newErrors.manager = "Project manager is required";
    if (!formData.startDate) newErrors.startDate = "Start date is required";
    if (!formData.endDate) newErrors.endDate = "End date is required";
    if (!formData.currency) newErrors.currency = "Currency is required";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      if (project?.id) {
        await axios.put(`${API_BASE}/projects/${project.id}`, formData);
      } else {
        await axios.post(`${API_BASE}/projects/`, formData);
      }
      onSave?.();
      onClose();
    } catch (err) {
      console.error("Error saving project:", err);
      alert("Failed to save project");
    }
  };

  if (!isOpen) return null;

  const STEP_ICONS = [
    { icon: FileText, label: "Details" },
    { icon: Workflow, label: "Workflow" },
    { icon: CalendarDays, label: "Timeline" },
    { icon: CreditCard, label: "Billing" },
    { icon: ClipboardCheck, label: "Review" },
  ];

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-6">
      <div className="bg-white w-full max-w-5xl max-h-[85vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-center p-5 border-b border-slate-200">
          <h2 className="text-xl font-semibold text-slate-900">
            {project ? (isViewMode ? "Project Summary" : "Edit Project") : "Create New Project"}
          </h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-100">
            <X className="w-5 h-5 text-slate-600" />
          </button>
        </div>

        {/* Stepper */}
        <div className="px-8 py-6 bg-slate-50 flex items-center justify-between">
          {STEP_ICONS.map((s, i) => {
            const Icon = s.icon;
            const index = i + 1;
            const isActive = index === step;
            const isCompleted = index < step;
            return (
              <div key={i} className="flex flex-col items-center flex-1 relative">
                {i < totalSteps - 1 && (
                  <div
                    className={`absolute top-5 left-[60%] w-full h-[2px] ${
                      isCompleted ? "bg-green-500" : "bg-slate-300"
                    }`}
                  />
                )}
                <div
                  className={`w-10 h-10 flex items-center justify-center rounded-full mb-2 ${
                    isActive
                      ? "bg-blue-600 text-white"
                      : isCompleted
                      ? "bg-green-500 text-white"
                      : "bg-slate-200 text-slate-500"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span
                  className={`text-xs font-medium ${
                    isActive
                      ? "text-blue-700"
                      : isCompleted
                      ? "text-green-600"
                      : "text-slate-500"
                  }`}
                >
                  {s.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Content */}
        <div className="p-8 space-y-6 overflow-y-auto flex-1 pb-20">
          {isViewMode && step === 5 ? (
            <Step5Review formData={formData} onSubmit={handleSubmit} />
          ) : (
            <>
              {step === 1 && (
                <Step1Details
                  formData={formData}
                  handleChange={handleChange}
                  managers={projectManagers}
                  loadingManagers={loadingManagers}
                  errors={errors}
                />
              )}
              {step === 2 && <Step2Workflow formData={formData} handleChange={handleChange} errors={errors} />}
              {step === 3 && <Step3Timeline formData={formData} handleChange={handleChange} errors={errors} />}
              {step === 4 && <Step4Billing formData={formData} handleChange={handleChange} errors={errors} />}
              {step === 5 && <Step5Review formData={formData} onSubmit={handleSubmit} />}
            </>
          )}
        </div>

        {/* Footer */}
        {!isViewMode && (
          <div className="flex justify-between pt-6 border-t border-slate-200 px-8 pb-5 bg-white">
            {step > 1 ? (
              <button onClick={handlePrev} className="px-6 py-2 rounded-lg text-slate-600 border border-slate-300 hover:bg-slate-100">
                ← Previous
              </button>
            ) : (
              <div />
            )}
            {step < totalSteps ? (
              <button onClick={handleNext} className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                Next →
              </button>
            ) : (
              <button onClick={handleSubmit} className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">
                {project ? "Update Project" : "Create Project"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// Update Step1Details to receive loading state and real managers
const Step1Details = ({ formData, handleChange, managers, loadingManagers, errors }: any) => (
  <div>
    <h3 className="text-lg font-semibold text-slate-800 mb-4">Project Details</h3>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <InputField name="name" label="Project Name *" value={formData.name} onChange={handleChange} errors={errors} />
      <InputField name="clientName" label="Client Name *" value={formData.clientName} onChange={handleChange} errors={errors} />

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-2">Project Manager *</label>
        <div className="relative">
          {loadingManagers ? (
            <div className="w-full px-4 py-3 bg-gray-50 border border-slate-300 rounded-xl text-slate-500 text-sm">
              Loading managers...
            </div>
          ) : managers.length === 0 ? (
            <div className="w-full px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm">
              No managers found
            </div>
          ) : (
            <select
              name="manager"
              value={formData.manager}
              onChange={handleChange}
              className="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl appearance-none pr-10 shadow-sm transition focus:ring-2 focus:ring-blue-500 hover:border-slate-400"
            >
              <option value="">Select Manager...</option>
              {managers?.map((manager: any) => (
                <option key={manager.id} value={manager.name}>
                  {manager.name} {manager.email ? `(${manager.email})` : ""}
                </option>
              ))}
            </select>
          )}
          <ChevronDown className="absolute right-4 top-3.5 w-5 h-5 text-slate-400 pointer-events-none" />
        </div>
        {errors.manager && <p className="text-red-500 text-xs mt-1">{errors.manager}</p>}
      </div>

      <InputField name="description" label="Project Description" value={formData.description} onChange={handleChange} errors={errors} />
    </div>
  </div>
);

const Step2Workflow = ({ formData, handleChange, errors }: any) => (
  <div>
    <h3 className="text-lg font-semibold text-slate-800 mb-4">Workflow & Setup</h3>
    <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-6">
      <SelectField name="projectType" label="Project Type" value={formData.projectType} onChange={handleChange} options={PROJECT_TYPES} errors={errors} />
      <SelectField name="priority" label="Priority" value={formData.priority} onChange={handleChange} options={PRIORITIES} errors={errors} />
      <SelectField name="department" label="Department" value={formData.department} onChange={handleChange} options={DEPARTMENTS} errors={errors} />
      <SelectField name="status" label="Status" value={formData.status} onChange={handleChange} options={STATUS} errors={errors} />
    </div>
  </div>
);

const Step3Timeline = ({ formData, handleChange, errors }: any) => (
  <div>
    <h3 className="text-lg font-semibold text-slate-800 mb-4">Timeline & Estimation</h3>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <InputField type="date" name="startDate" label="Start Date *" value={formData.startDate} onChange={handleChange} errors={errors} />
      <InputField type="date" name="endDate" label="End Date *" value={formData.endDate} onChange={handleChange} errors={errors} />
      <InputField type="date" name="actualEndDate" label="Actual End Date" value={formData.actualEndDate} onChange={handleChange} errors={errors} />

      {/* NEW: Estimated & Actual Hours Side by Side */}
      <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
        <InputField
          type="number"
          step="0.5"
          min="0"
          name="estimatedHours"
          label="Estimated Hours"
          value={formData.estimatedHours}
          onChange={handleChange}
          errors={errors}
          placeholder="e.g. 160"
        />
        <InputField
          type="number"
          step="0.5"
          min="0"
          name="actualHours"
          label="Actual Hours"
          value={formData.actualHours}
          onChange={handleChange}
          errors={errors}
          placeholder="Enter actual hours spent"
        />
      </div>
    </div>
  </div>
);

const Step4Billing = ({ formData, handleChange, errors }: any) => (
  <div>
    <h3 className="text-lg font-semibold text-slate-800 mb-4">Billing & Proposal</h3>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <SelectField name="currency" label="Currency *" value={formData.currency} onChange={handleChange} options={CURRENCIES} errors={errors} />
      <InputField type="number" name="estimatedCost" label="Estimated Cost" value={formData.estimatedCost} onChange={handleChange} errors={errors} />
    </div>
  </div>
);

const Step5Review = ({ formData, onSubmit }: any) => (
  <div className="space-y-6">
    <div className="flex items-center gap-3 mb-6">
      <ClipboardList className="w-8 h-8 text-blue-600" />
      <div>
        <h3 className="text-2xl font-bold text-slate-900">Review Project Summary</h3>
        <p className="text-slate-600">Confirm all details before creating the project</p>
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {/* Project Basics */}
      <SummaryCard
        icon={<Briefcase className="w-5 h-5 text-indigo-600" />}
        title="Project Basics"
        data={[
          { label: "Project Name", value: formData.name || "—" },
          { label: "Client Name", value: formData.clientName || "—" },
          { label: "Manager", value: formData.manager || "—" },
          { label: "Description", value: formData.description || "No description" },
        ]}
      />

      {/* Workflow & Setup */}
      <SummaryCard
        icon={<Workflow className="w-5 h-5 text-purple-600" />}
        title="Workflow & Classification"
        data={[
          { label: "Project Type", value: formData.projectType || "—" },
          { label: "Priority", value: formData.priority || "—" },
          { label: "Department", value: formData.department || "—" },
          { label: "Status", value: formData.status || "Not Started" },
        ]}
      />

      {/* Timeline & Hours */}
      <SummaryCard
        icon={<CalendarDays className="w-5 h-5 text-green-600" />}
        title="Timeline & Effort"
        data={[
          { label: "Start Date", value: formData.startDate || "—" },
          { label: "Planned End Date", value: formData.endDate || "—" },
          { label: "Actual End Date", value: formData.actualEndDate || "—" },
          { label: "Estimated Hours", value: formData.estimatedHours ? `${formData.estimatedHours} hrs` : "—" },
          { label: "Actual Hours", value: formData.actualHours ? `${Number(formData.actualHours).toFixed(1)} hrs` : "—" },
        ]}
      />

      {/* Financials */}
      <SummaryCard
        icon={<CreditCard className="w-5 h-5 text-emerald-600" />}
        title="Financials"
        data={[
          { label: "Currency", value: formData.currency || "—" },
          { label: "Estimated Cost", value: formData.estimatedCost ? `${formData.currency} ${formData.estimatedCost}` : "—" },
        ]}
      />
    </div>

    {/* Submit Button */}
    <div className="flex justify-end mt-8 pt-6 border-t border-slate-200">
      <button
        onClick={onSubmit}
        className="px-8 py-3 bg-gradient-to-r from-green-600 to-emerald-600 text-white font-semibold rounded-xl hover:from-green-700 hover:to-emerald-700 shadow-lg hover:shadow-xl transition-all duration-200"
      >
        {formData.id ? "Update Project" : "Create Project"}
      </button>
    </div>
  </div>
);

const SummaryCard = ({ title, icon, data }: any) => (
  <div className="bg-gradient-to-br from-white to-slate-50 border border-slate-200 rounded-2xl p-6 shadow-md hover:shadow-lg transition-all duration-300">
    <div className="flex items-center gap-3 mb-5">
      <div className="p-2 bg-white rounded-lg shadow-sm border border-slate-200">
        {icon}
      </div>
      <h4 className="text-sm font-bold uppercase tracking-wider text-slate-700">{title}</h4>
    </div>
    <div className="space-y-3">
      {data.map((item: any, i: number) => (
        <div key={i} className="flex justify-between items-center">
          <span className="text-sm text-slate-600">{item.label}</span>
          <span className="text-sm font-semibold text-slate-900">
            {item.value || "—"}
          </span>
        </div>
      ))}
    </div>
  </div>
);

const InputField = ({ label, name, value, errors, type = "text", ...props }: any) => {
  // Safely handle number inputs: undefined or null → empty appearance, but controlled
  const displayValue = type === "number" 
    ? (value === null || value === undefined || value === "" ? "" : String(value))
    : (value ?? "");

  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-2">{label}</label>
      <input
        type={type}
        name={name}
        value={displayValue}
        onChange={props.onChange}
        className="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm hover:border-slate-400"
        {...props}
      />
      {errors?.[name] && <p className="text-red-500 text-xs mt-1">{errors[name]}</p>}
    </div>
  );
};

const SelectField = ({ label, name, value, options, errors, ...props }: any) => (
  <div>
    <label className="block text-sm font-medium text-slate-700 mb-2">{label}</label>
    <div className="relative">
      <select
        name={name}
        value={value}
        {...props}
        className="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl appearance-none pr-10 shadow-sm transition focus:ring-2 focus:ring-blue-500 hover:border-slate-400"
      >
        <option value="">Select...</option>
        {options.map((opt: string) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
      <ChevronDown className="absolute right-4 top-3.5 w-5 h-5 text-slate-400 pointer-events-none" />
    </div>
    {errors && errors[name] && (
      <p className="text-red-500 text-xs mt-1">{errors[name]}</p>
    )}
  </div>
);
