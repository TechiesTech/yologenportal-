import type { CandidateDocumentType, CandidateStage } from "../../shared/types";

export const PIPELINE_STAGES: CandidateStage[] = [
  "New",
  "Assigned",
  "Profile Confirmed",
  "Documents Pending",
  "Documents Verified",
  "Interview",
  "Selected",
  "Visa Processing",
  "Joined",
];

export const STAGE_OPTIONS: CandidateStage[] = [
  ...PIPELINE_STAGES,
  "Rejected",
  "Withdrawn",
];

export const STAGE_COLORS: Record<string, string> = {
  New: "bg-blue-50 text-blue-700",
  Assigned: "bg-violet-50 text-violet-700",
  "Profile Confirmed": "bg-indigo-50 text-indigo-700",
  "Documents Pending": "bg-amber-50 text-amber-800",
  "Documents Verified": "bg-emerald-50 text-emerald-700",
  Interview: "bg-purple-50 text-purple-700",
  Selected: "bg-teal-50 text-teal-700",
  "Visa Processing": "bg-cyan-50 text-cyan-700",
  Joined: "bg-emerald-100 text-emerald-800",
  Rejected: "bg-rose-50 text-rose-700",
  Withdrawn: "bg-slate-100 text-slate-600",
};

export const REQUIRED_DOCS: CandidateDocumentType[] = [
  "passport_front",
  "passport_back",
  "pan_card",
  "aadhar_card",
  "photo",
  "resume",
  "education",
];

export const DOCUMENT_LIST: Array<{
  type: CandidateDocumentType;
  label: string;
  required: boolean;
}> = [
  { type: "passport_front", label: "Passport front", required: true },
  { type: "passport_back", label: "Passport back", required: true },
  { type: "pan_card", label: "PAN card", required: true },
  { type: "aadhar_card", label: "Aadhaar card", required: true },
  { type: "photo", label: "Photo", required: true },
  { type: "resume", label: "Resume", required: true },
  { type: "education", label: "Education certificates", required: true },
  { type: "experience_letter", label: "Experience letter", required: false },
  { type: "driving_licence", label: "Driving licence", required: false },
  { type: "police_clearance", label: "Police clearance", required: false },
  { type: "medical_report", label: "Medical report", required: false },
  { type: "attestation", label: "Attestation", required: false },
];

export const SOCIAL_MEDIA_OPTIONS = [
  "Instagram",
  "Facebook",
  "LinkedIn",
  "YouTube",
  "WhatsApp",
  "Telegram",
  "Other",
];

export const ALLOWED_DOC_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
];

export const MAX_DOC_BYTES = 5 * 1024 * 1024;

export function formatDate(value?: string): string {
  if (!value) return "—";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.valueOf()) ? String(value) : date.toLocaleDateString();
}

