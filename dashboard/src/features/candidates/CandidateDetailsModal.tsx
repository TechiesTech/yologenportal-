import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, ChevronRight, Eye, FileText, LoaderCircle, Upload, X } from "lucide-react";
import type {
  Candidate,
  CandidateDetailsInput,
  CandidateDocumentType,
  CandidateStage,
  CandidateStageInput,
  Employee,
  Job,
  Profile,
} from "../../shared/types";
import { ApiValidationError, candidateApi } from "./candidateApi";
import {
  ALLOWED_DOC_TYPES,
  DOCUMENT_LIST,
  MAX_DOC_BYTES,
  PIPELINE_STAGES,
  REQUIRED_DOCS,
} from "./candidateConstants";

interface Props {
  applicationId: string;
  profile: Profile;
  onClose: () => void;
  onChanged: () => Promise<void>;
  notify: (message: string, kind?: "success" | "error") => void;
}

type DetailValues = Record<keyof Omit<CandidateDetailsInput, "consent">, string>;

const NEXT_STEP_GUIDANCE: Record<string, string> = {
  New: "Step 2 (Admin): Assign an active counsellor.",
  Assigned: "Step 3 (Counsellor): Call candidate, confirm profile & move to Profile Confirmed.",
  "Profile Confirmed": "Step 4 (Counsellor): Save candidate consent & details, then move to Documents Pending.",
  "Documents Pending": "Step 5 (Counsellor): Upload and verify all 7 required documents before Documents Verified.",
  "Documents Verified": "Step 6 (Counsellor): Schedule an interview date and move to Interview.",
  Interview: "Step 6 (Counsellor): Record interview outcome and move to Selected.",
  Selected: "Step 6 (Counsellor): Ensure passport number & expiry (valid for 180+ days) are saved before Visa Processing.",
  "Visa Processing": "Step 6 (Counsellor): Mark as Joined once candidate starts.",
  Joined: "Process complete — Candidate has joined.",
  Rejected: "Closed — Candidate application was rejected.",
  Withdrawn: "Closed — Candidate withdrew application.",
};

const DETAIL_FIELDS: Array<{
  key: keyof DetailValues;
  label: string;
  type?: string;
  pattern?: string;
  maxLength?: number;
  placeholder?: string;
  title?: string;
}> = [
    { key: "father_name", label: "Father name" },
    {
      key: "passport_number",
      label: "Passport number",
      pattern: "[A-Za-z][0-9]{7}",
      maxLength: 8,
      placeholder: "e.g. N1234567",
      title: "1 uppercase letter followed by 7 digits (e.g. N1234567)",
    },
    { key: "passport_expiry", label: "Passport expiry", type: "date" },
    {
      key: "pan_number",
      label: "PAN number",
      pattern: "[A-Za-z]{5}[0-9]{4}[A-Za-z]",
      maxLength: 10,
      placeholder: "e.g. ABCDE1234F",
      title: "5 letters, 4 digits, 1 letter (e.g. ABCDE1234F)",
    },
    {
      key: "aadhar_number",
      label: "Aadhaar number",
      pattern: "[2-9][0-9]{11}",
      maxLength: 12,
      placeholder: "12-digit Aadhaar number",
      title: "12 digits starting with 2–9 (e.g. 234567890123)",
    },
    { key: "current_location", label: "Current location" },
    { key: "address", label: "Address" },
    { key: "emergency_name", label: "Emergency contact name" },
    { key: "emergency_mobile", label: "Emergency contact mobile", type: "tel" },
    { key: "overseas_experience", label: "Overseas experience" },
    { key: "languages", label: "Languages" },
    { key: "expected_salary", label: "Expected salary" },
    { key: "available_from", label: "Available from", type: "date" },
  ];

const INITIAL_DETAILS: DetailValues = {
  father_name: "",
  passport_number: "",
  passport_expiry: "",
  pan_number: "",
  aadhar_number: "",
  address: "",
  current_location: "",
  marital_status: "",
  emergency_name: "",
  emergency_mobile: "",
  overseas_experience: "",
  languages: "",
  expected_salary: "",
  available_from: "",
  interview_date: "",
};

const inputClass =
  "mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-purple-400 focus:ring-4 focus:ring-purple-100";

function dateValue(value?: string): string {
  return value ? String(value).slice(0, 10) : "";
}

export default function CandidateDetailsModal({
  applicationId,
  profile,
  onClose,
  onChanged,
  notify,
}: Props) {
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [counsellors, setCounsellors] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [details, setDetails] = useState<DetailValues>(INITIAL_DETAILS);
  const [interviewDate, setInterviewDate] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [assignee, setAssignee] = useState("");
  const [reviewingDoc, setReviewingDoc] = useState<CandidateDocumentType | null>(null);
  const [reviewStatus, setReviewStatus] = useState<"Verified" | "Rejected">("Verified");
  const [reviewReason, setReviewReason] = useState("");
  const [selectedStep, setSelectedStep] = useState("");
  const [confirmExit, setConfirmExit] = useState<"" | "Rejected" | "Withdrawn">("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await candidateApi.getCandidate(applicationId);
      setCandidate(result);
      if (result.job_id) {
        candidateApi.getJob(result.job_id).then(setJob).catch(() => setJob(null));
      }
      setDetails({
        father_name: result.father_name ?? "",
        passport_number: (result.passport_number ?? "").toUpperCase(),
        passport_expiry: dateValue(result.passport_expiry),
        pan_number: (result.pan_number ?? "").toUpperCase(),
        aadhar_number: result.aadhar_number ?? "",
        address: result.address ?? "",
        current_location: result.current_location ?? "",
        marital_status: result.marital_status ?? "",
        emergency_name: result.emergency_name ?? "",
        emergency_mobile: result.emergency_mobile ?? "",
        overseas_experience: result.overseas_experience ?? "",
        languages: result.languages ?? "",
        expected_salary: result.expected_salary ?? "",
        available_from: dateValue(result.available_from),
        interview_date: dateValue(result.interview_date),
      });
      setInterviewDate(dateValue(result.interview_date));
      setFollowUpDate(dateValue(result.follow_up_date));
      setAssignee(result.assigned_to?.emp_id ?? "");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load candidate details");
    } finally {
      setLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !working) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, working]);

  useEffect(() => {
    if (profile.role !== "admin") return;
    let active = true;
    candidateApi
      .listActiveEmployees("counsellor")
      .then((result) => {
        if (active) setCounsellors(result.items || []);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not load active counsellors");
        }
      });
    return () => {
      active = false;
    };
  }, [profile.role]);

  async function runAction(action: () => Promise<{ message: string }>, successMessage: string) {
    setWorking(true);
    setError("");
    setFieldErrors({});
    try {
      const result = await action();
      notify(result?.message || successMessage);
      await load();
      await onChanged();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : successMessage;
      setError(message);
      if (cause instanceof ApiValidationError) {
        setFieldErrors(cause.fieldErrors);
      }
      notify(message, "error");
    } finally {
      setWorking(false);
    }
  }

  function updateDetail(key: keyof DetailValues, value: string) {
    const nextValue =
      key === "passport_number" || key === "pan_number"
        ? value.toUpperCase()
        : value;
    setDetails((cur) => ({ ...cur, [key]: nextValue }));
    setFieldErrors((cur) => {
      if (!cur[key]) return cur;
      const next = { ...cur };
      delete next[key];
      return next;
    });
  }

  function buildDetailsPayload(): CandidateDetailsInput {
    // The counsellor has already collected this information from the candidate;
    // record the internal workflow marker automatically without another prompt.
    const raw: Record<string, string | boolean> = { ...details, consent: true };
    return Object.fromEntries(
      Object.entries(raw)
        .map(([key, value]) => [key, typeof value === "string" ? value.trim() : value])
        .filter(([, value]) => value !== "" && value !== null && value !== undefined && value !== false),
    ) as CandidateDetailsInput;
  }

  function saveDetails(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void runAction(
      () => candidateApi.updateDetails(applicationId, buildDetailsPayload()),
      "Candidate details saved",
    );
  }

  function saveAndConfirmProfile() {
    void runAction(async () => {
      await candidateApi.updateDetails(applicationId, buildDetailsPayload());
      return candidateApi.changeStage(applicationId, { stage: "Profile Confirmed" });
    }, "Profile confirmed");
  }

  function advanceToStage(targetStage: CandidateStageInput["stage"]) {
    if (targetStage === "Profile Confirmed") {
      saveAndConfirmProfile();
      return;
    }
    void runAction(async () => {
      await candidateApi.updateDetails(applicationId, buildDetailsPayload());
      if (targetStage === "Interview" && !interviewDate) {
        throw new Error("Select an interview date before moving to Interview");
      }
      if (targetStage === "Visa Processing" && !hasPassportForVisa) {
        throw new Error("Passport number and a valid expiry date are required before Visa Processing");
      }
      return candidateApi.changeStage(applicationId, {
        stage: targetStage,
        interview_date: targetStage === "Interview" ? interviewDate : undefined,
      });
    }, `Moved to ${targetStage}`);
  }

  function uploadDocument(docType: CandidateDocumentType, file?: File) {
    if (!file) return;
    if (!ALLOWED_DOC_TYPES.includes(file.type)) {
      setError("Use PDF, JPG or PNG files only.");
      return;
    }
    if (file.size > MAX_DOC_BYTES) {
      setError("Documents must be 5 MB or smaller.");
      return;
    }
    void runAction(
      () => candidateApi.uploadDocument(applicationId, docType, file),
      "Document uploaded",
    );
  }

  async function openDocumentBlob(docType: CandidateDocumentType) {
    setWorking(true);
    setError("");
    try {
      await candidateApi.openDocument(applicationId, docType);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not open document";
      setError(message);
      notify(message, "error");
    } finally {
      setWorking(false);
    }
  }

  function submitReview(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!reviewingDoc) return;
    void runAction(
      () =>
        candidateApi.reviewDocument(applicationId, reviewingDoc, {
          status: reviewStatus,
          reason: reviewStatus === "Rejected" ? reviewReason.trim() : undefined,
        }),
      `Document ${reviewStatus.toLowerCase()}`,
    );
    setReviewingDoc(null);
    setReviewReason("");
  }

  if (loading && !candidate) {
    return (
      <div className="fixed inset-0 z-50 grid place-items-end bg-slate-950/50 p-0 backdrop-blur-sm sm:place-items-center sm:p-5">
        <div className="flex min-h-40 w-full max-w-3xl items-center justify-center gap-2 rounded-t-2xl bg-white text-xs text-slate-500 sm:rounded-2xl">
          <LoaderCircle className="animate-spin" size={17} />
          Loading candidate…
        </div>
      </div>
    );
  }

  const isAdmin = profile.role === "admin";
  const isEmployee = profile.role === "employee";
  const canManage = isAdmin || profile.role === "counsellor";
  const currentStage = candidate?.stage ?? "";
  const currentStageIndex = PIPELINE_STAGES.indexOf(currentStage as CandidateStage);
  const isClosedExit = currentStage === "Rejected" || currentStage === "Withdrawn";
  const isClosed = isClosedExit || currentStage === "Joined";
  const nextStage =
    currentStageIndex >= 0 && currentStageIndex < PIPELINE_STAGES.length - 1
      ? PIPELINE_STAGES[currentStageIndex + 1]
      : null;
  // Open the next actionable editor by default. Completed stages remain
  // selectable from the rail so their stage-specific data can be edited too.
  const activeStep = selectedStep || nextStage || currentStage;
  const guidanceText = NEXT_STEP_GUIDANCE[currentStage] ?? "";

  const NEXT_STAGE_MAP: Record<string, string[]> = {
    Assigned: ["Profile Confirmed"],
    "Profile Confirmed": ["Documents Pending", "Documents Verified"],
    "Documents Pending": ["Documents Verified"],
    "Documents Verified": ["Interview"],
    Interview: ["Interview", "Selected"],
    Selected: ["Visa Processing"],
    "Visa Processing": ["Joined"],
  };
  const allowedNext = new Set(NEXT_STAGE_MAP[currentStage] ?? []);
  if (isAdmin && isClosedExit) allowedNext.add("Profile Confirmed");
  if (isAdmin && currentStage === "Joined") allowedNext.add("Withdrawn");
  const seatFilled = job?.left !== undefined && job.left <= 0;

  const requiredDocsVerified = REQUIRED_DOCS.every(
    (doc) => candidate?.documents?.[doc]?.status === "Verified",
  );
  const stageAdvanceReady = (step: CandidateStage) =>
    !["Documents Verified", "Interview", "Selected", "Visa Processing", "Joined"].includes(step) ||
    requiredDocsVerified;
  const minPassportExpiry = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 180);
    return d.toISOString().slice(0, 10);
  })();
  const hasPassportForVisa = !!(
    (candidate?.passport_number || details.passport_number.trim()) &&
    (candidate?.passport_expiry || details.passport_expiry.trim()) >= minPassportExpiry
  );
  const formatDateTime = (value?: string) =>
    value ? new Date(value).toLocaleString() : "—";
  const timeline = [
    ...(candidate?.created_at
      ? [{ action: "Application created", by: candidate?.created_by?.name || "—", at: candidate?.created_at ?? "" }]
      : []),
    ...(candidate?.history ?? []),
  ].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  const timelineEnd = timeline.length ? new Date(timeline[timeline.length - 1].at) : new Date();
  const timelineStart = candidate?.created_at ? new Date(candidate.created_at) : timelineEnd;
  const totalDays = Math.max(
    0,
    Math.ceil((timelineEnd.getTime() - timelineStart.getTime()) / 86400000),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !working) onClose();
      }}
    >
      <section
        className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-7"
        role="dialog"
        aria-modal="true"
        aria-labelledby="candidate-detail-title"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="mb-1 text-[10px] font-bold tracking-[.18em] text-purple-700">
              {candidate?.application_id ?? applicationId} · {candidate?.job_id ?? ""}
            </p>
            <h2 id="candidate-detail-title" className="font-serif text-2xl text-slate-900">
              {candidate?.name ?? "Candidate details"}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {candidate?.job_name ?? "Candidate record"} · {currentStage}
            </p>
          </div>
          <button
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
            type="button"
            aria-label="Close"
            disabled={working}
            onClick={onClose}
          >
            <X size={19} />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"
          >
            {error}
            <button type="button" className="shrink-0 font-semibold underline" onClick={() => void load()}>
              Refresh
            </button>
          </div>
        )}

        {!candidate ? (
          <div className="py-10 text-center text-xs text-slate-500">
            Candidate record unavailable.
          </div>
        ) : isEmployee ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
              {[
                ["Application ID", candidate.application_id],
                ["Opportunity", `${candidate.job_id} · ${candidate.job_name}`],
                ["Candidate name", candidate.name],
                ["Mobile", candidate.mobile || "—"],
                ["Current stage", candidate.stage],
                ["Assigned counsellor", candidate.assigned_to?.name || "Unassigned"],
              ].map(([label, val]) => (
                <div key={label}>
                  <span className="block text-[10px] text-slate-500">{label}</span>
                  <strong className="mt-0.5 block text-xs font-semibold text-slate-800">
                    {val}
                  </strong>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              Candidate profile details and documents are read-only for your role.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden">
              <div className="mb-5 grid gap-5 lg:grid-cols-2">
              <section className="rounded-xl border border-slate-200 p-4">
                <h3 className="text-xs font-semibold text-slate-800">
                  Basic details and referred by
                </h3>
                <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-slate-50/70 p-3 text-xs sm:grid-cols-3">
                  {[
                    ["Candidate name", candidate.name],
                    ["Father name", candidate.father_name],
                    ["Mobile", candidate.mobile],
                    ["Email", candidate.email],
                    ["Date of birth", candidate.date_of_birth],
                    ["Gender", candidate.gender],
                    ["Experience", candidate.experience],
                    ["Qualification", candidate.qualification],
                    ["Referred by", candidate.referred_by?.type],
                    ["Referrer name", candidate.referred_by?.name],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <span className="block text-[10px] text-slate-500">{label}</span>
                      <strong className="mt-0.5 block break-words text-xs font-semibold text-slate-800">
                        {value || "—"}
                      </strong>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 p-4">
                <h3 className="text-xs font-semibold text-slate-800">
                  Consent date and remaining details
                </h3>
                <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-slate-50/70 p-3 text-xs sm:grid-cols-3">
                  <div>
                    <span className="block text-[10px] text-slate-500">Consent date</span>
                    <strong className="mt-0.5 block text-xs font-semibold text-slate-800">
                      {formatDateTime(candidate.consent_at)}
                    </strong>
                  </div>
                  {[
                    ["Passport number", candidate.passport_number],
                    ["Passport expiry", candidate.passport_expiry],
                    ["PAN number", candidate.pan_number],
                    ["Aadhaar number", candidate.aadhar_number],
                    ["Current location", candidate.current_location],
                    ["Address", candidate.address],
                    ["Marital status", candidate.marital_status],
                    ["Emergency contact", candidate.emergency_name],
                    ["Emergency mobile", candidate.emergency_mobile],
                    ["Overseas experience", candidate.overseas_experience],
                    ["Languages", candidate.languages],
                    ["Expected salary", candidate.expected_salary],
                    ["Available from", candidate.available_from],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <span className="block text-[10px] text-slate-500">{label}</span>
                      <strong className="mt-0.5 block break-words text-xs font-semibold text-slate-800">
                        {value || "—"}
                      </strong>
                    </div>
                  ))}
                </div>
              </section>
              </div>

            <section className="mb-5 rounded-xl border border-slate-200 p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-800">Documents</h3>
                <span className="text-[10px] text-slate-500">Status overview · select a stage to edit</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {DOCUMENT_LIST.map(({ type, label, required }) => {
                  const doc = candidate.documents?.[type];
                  return (
                    <div
                      key={type}
                      className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2.5"
                    >
                      <FileText className="shrink-0 text-slate-400" size={15} />
                      <div className="min-w-0 flex-1">
                        <strong className="block truncate text-[11px] font-semibold text-slate-700">
                          {label}{required ? " *" : ""}
                        </strong>
                        <span className={`mt-0.5 block text-[10px] ${doc?.status === "Verified" ? "text-emerald-700" : doc?.status === "Rejected" ? "text-rose-700" : "text-slate-500"}`}>
                          {doc?.status ?? "Not uploaded"}
                        </span>
                        {doc && (
                          <span className="mt-0.5 block text-[9px] text-slate-500">
                            {doc.uploaded_by || "—"} · {formatDateTime(doc.uploaded_at)}
                          </span>
                        )}
                      </div>
                      {doc && (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-semibold text-slate-600 hover:text-purple-700 disabled:opacity-50"
                          title={`View ${label}`}
                          disabled={working}
                          onClick={() => void openDocumentBlob(type)}
                        >
                          <Eye size={13} />
                          View
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section></div>

            <section className="hidden mb-5 rounded-xl border border-slate-200 p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-800">Timeline</h3>
                <span className="text-[10px] font-semibold text-slate-500">Total days: {totalDays}</span>
              </div>
              {timeline.length ? (
                <ol className="grid gap-2 sm:grid-cols-2">
                  {timeline.map((entry, index) => (
                    <li key={`${entry.at}-${entry.action}-${index}`} className="rounded-lg bg-slate-50 px-3 py-2">
                      <strong className="block text-[10px] font-medium text-slate-700">{entry.action}</strong>
                      <span className="mt-1 block text-[9px] text-slate-500">
                        {formatDateTime(entry.at)} · {entry.by || "—"}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-[10px] text-slate-500">No timeline activity recorded.</p>
              )}
            </section>

            <div className="mb-5 overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-purple-50/40 p-4 shadow-sm">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[.16em] text-purple-700">Stage journey</p>
                  <h3 className="mt-1 text-sm font-semibold text-slate-900">
                    {isClosed ? "Recruitment complete" : `Currently ${currentStage}`}
                  </h3>
                </div>
                <span className="rounded-full bg-purple-50 px-2.5 py-1 text-[10px] font-bold text-purple-700">
                  Stage {Math.max(currentStageIndex + 1, 1)} of {PIPELINE_STAGES.length}
                </span>
              </div>

              <div className="relative">
                <div className="pointer-events-none absolute left-[5.5%] right-[5.5%] top-[22px] h-0.5 bg-slate-200" />
                <ol className="relative grid grid-cols-9 gap-1">
                  {PIPELINE_STAGES.map((step, index) => {
                    const isDone = currentStageIndex > index;
                    const isCurrent = currentStageIndex === index;
                    const isNext = currentStageIndex >= 0 && currentStageIndex + 1 === index;
                    const isFocused = activeStep === step;
                    const isSelectable = canManage && !isClosed && (isDone || isCurrent || allowedNext.has(step));
                    return (
                      <li key={step} className="min-w-0">
                        <button
                          type="button"
                          disabled={!isSelectable}
                          title={allowedNext.has(step) && !stageAdvanceReady(step) ? "Open the document verification checklist" : undefined}
                          onClick={() => {
                            if (!isSelectable) return;
                            if (allowedNext.has(step) && stageAdvanceReady(step)) {
                              advanceToStage(step as CandidateStageInput["stage"]);
                            } else {
                              setSelectedStep(step);
                            }
                          }}
                          className={`group flex min-h-[76px] w-full flex-col items-center rounded-lg px-1 py-2 text-center transition ${isFocused
                            ? "text-purple-800"
                            : isSelectable
                              ? "hover:bg-white/80"
                              : "cursor-default opacity-60"
                            }`}
                        >
                          <div className="flex w-full shrink-0 items-center justify-center">
                            <span className={`relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full text-[10px] font-bold ${isFocused ? "ring-2 ring-purple-300 ring-offset-2" : "ring-4 ring-white"} ${isDone
                              ? "bg-emerald-100 text-emerald-700"
                              : isCurrent
                                ? "bg-purple-700 text-white shadow-sm"
                                : isNext
                                  ? "bg-purple-50 text-purple-700 ring-1 ring-purple-200"
                                  : "bg-slate-100 text-slate-400"
                              }`}>{isDone ? <Check size={13} /> : index + 1}</span>
                          </div>
                          <strong className={`mt-2 block break-words text-[9px] leading-tight ${isDone ? "text-emerald-700" : isCurrent ? "text-purple-800" : "text-slate-600"}`}>{step}</strong>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>

              {isClosed && (
                <p className="mt-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[11px] font-medium text-slate-600">
                  This workflow is complete or closed. All stages are visible, but editing is disabled.
                </p>
              )}
            </div>

            <div className="hidden mb-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {isClosed
                    ? "Recruitment progress (workflow complete · view only)"
                    : "Recruitment progress (select a completed stage to edit)"}
                </span>
              </div>

              <div className="overflow-x-auto pb-1">
                <ol className="flex min-w-[780px] items-center">
                  {PIPELINE_STAGES.map((step, index) => {
                    const isDone = currentStageIndex > index;
                    const isCurrent = currentStageIndex === index;
                    const isNext = currentStageIndex >= 0 && currentStageIndex + 1 === index;
                    const isFocused = activeStep === step;
                    const isSelectable =
                      canManage &&
                      !isClosed &&
                      (isDone || isCurrent || allowedNext.has(step));
                    return (
                      <li key={step} className="flex flex-1 items-center last:flex-none">
                        <button
                          type="button"
                          disabled={!isSelectable}
                          onClick={() => isSelectable && setSelectedStep(step)}
                          className={`flex flex-col items-center rounded-lg px-1.5 py-1 text-center transition disabled:cursor-default ${isFocused ? "bg-white shadow-sm ring-1 ring-purple-300" : isSelectable ? "hover:bg-white/70" : ""
                            }`}
                        >
                          <span
                            className={`grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold transition ${isDone
                              ? "bg-emerald-600 text-white"
                              : isCurrent
                                ? "bg-purple-700 text-white ring-4 ring-purple-100"
                                : isNext
                                  ? "border-2 border-purple-400 bg-purple-50 text-purple-700"
                                  : "border border-slate-300 bg-white text-slate-400"
                              }`}
                          >
                            {isDone ? <Check size={12} /> : index + 1}
                          </span>
                          <span
                            className={`mt-1.5 whitespace-nowrap text-[10px] ${isCurrent
                              ? "font-bold text-purple-800"
                              : isDone
                                ? "font-semibold text-emerald-700"
                                : isNext
                                  ? "font-semibold text-purple-700"
                                  : "text-slate-400"
                              }`}
                          >
                            {step}
                          </span>
                          <span className="mt-0.5 text-[8px] font-semibold uppercase tracking-wide text-slate-400">
                            {isDone ? "Completed · Edit" : isCurrent ? "Current · Edit" : isNext ? "Next" : ""}
                          </span>
                        </button>
                        {index < PIPELINE_STAGES.length - 1 && (
                          <div
                            className={`mx-1 mb-5 h-0.5 flex-1 ${isDone ? "bg-emerald-400" : isCurrent ? "bg-purple-300" : "bg-slate-200"
                              }`}
                          />
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>

              {isClosed && (
                <p className="mt-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] font-medium text-slate-600">
                  This workflow is complete or closed. The record is view-only.
                </p>
              )}

              {guidanceText && (
                <p className="mt-2 flex items-center gap-1.5 rounded-lg border border-slate-100 bg-white px-3 py-2 text-[11px] font-medium text-slate-700">
                  <ChevronRight size={14} className="shrink-0 text-purple-700" />
                  <span>{guidanceText}</span>
                </p>
              )}
            </div>

            {activeStep === "New" && (
              <div className="mb-5 rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-white to-purple-50/50 p-5 shadow-sm">
                <h3 className="text-xs font-semibold text-slate-800">
                  Intake details
                </h3>
                <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-slate-50/70 p-3 text-xs sm:grid-cols-3">
                  <div><span className="block text-[10px] text-slate-500">Opportunity</span><strong className="text-slate-800">{candidate.job_id} · {candidate.job_name}</strong></div>
                  <div><span className="block text-[10px] text-slate-500">Mobile</span><strong className="text-slate-800">{candidate.mobile || "—"}</strong></div>
                  <div><span className="block text-[10px] text-slate-500">Email</span><strong className="text-slate-800">{candidate.email || "—"}</strong></div>
                  <div><span className="block text-[10px] text-slate-500">Father name</span><strong className="text-slate-800">{candidate.father_name || "—"}</strong></div>
                  <div><span className="block text-[10px] text-slate-500">Date of birth</span><strong className="text-slate-800">{candidate.date_of_birth || "—"}</strong></div>
                  <div><span className="block text-[10px] text-slate-500">Gender</span><strong className="text-slate-800">{candidate.gender || "—"}</strong></div>
                  <div><span className="block text-[10px] text-slate-500">Experience</span><strong className="text-slate-800">{candidate.experience || "—"}</strong></div>
                  <div><span className="block text-[10px] text-slate-500">Qualification</span><strong className="text-slate-800">{candidate.qualification || "—"}</strong></div>
                  <div><span className="block text-[10px] text-slate-500">Referred by</span><strong className="text-slate-800">{candidate.referred_by?.type || "—"}{candidate.referred_by?.name ? ` · ${candidate.referred_by.name}` : ""}</strong></div>
                  <div className="col-span-2 sm:col-span-3"><span className="block text-[10px] text-slate-500">Intake notes</span><strong className="text-slate-800">{candidate.notes || "—"}</strong></div>
                </div>
              </div>
            )}

            {activeStep === "Assigned" && (
              <div className="mb-5 rounded-xl border border-slate-200 p-4">
                <p className="text-[10px] font-bold uppercase tracking-[.16em] text-purple-700">Team ownership</p>
                <h3 className="mt-1 text-sm font-semibold text-slate-900">Counsellor assignment</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Current: <strong className="text-slate-900">{candidate.assigned_to?.name ?? "Unassigned"}</strong>
                  {candidate.assigned_to?.emp_id ? ` (${candidate.assigned_to.emp_id})` : ""}
                </p>
                {profile.role === "admin" && (
                  <form
                    className="mt-5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (assignee) {
                        void runAction(
                          () => candidateApi.assignCounsellor(applicationId, assignee),
                          "Counsellor assigned",
                        );
                      }
                    }}
                  >
                    {counsellors.length === 0 ? (
                      <p className="text-xs text-slate-500">No active counsellors available.</p>
                    ) : (
                      <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto]">
                        <label className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          Assign counsellor
                          <select
                          className={`${inputClass} mt-1.5 min-w-0`}
                          aria-label="Assign counsellor"
                          value={assignee}
                          onChange={(e) => setAssignee(e.target.value)}
                        >
                          <option value="">Select a counsellor</option>
                          {counsellors.map((m) => (
                            <option key={m.id} value={m.emp_id}>
                              {m.name} · {m.emp_id}
                            </option>
                          ))}
                          </select>
                        </label>
                        <button
                          type="submit"
                          className="h-[42px] self-end rounded-lg bg-purple-700 px-5 text-xs font-semibold text-white shadow-sm hover:bg-purple-800 disabled:opacity-50"
                          disabled={!assignee || working}
                        >
                          {working ? "Saving…" : "Assign"}
                        </button>
                      </div>
                    )}
                  </form>
                )}
              </div>
            )}

            {activeStep === "Profile Confirmed" && canManage && (
              <form
                className="mb-5 rounded-xl border border-slate-200 p-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (allowedNext.has("Profile Confirmed")) saveAndConfirmProfile();
                  else saveDetails(e);
                }}
              >
                <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div>
                      <h3 className="text-xs font-semibold text-slate-800">
                        Candidate details
                    </h3>
                    <p className="mt-1 text-[10px] text-slate-500">
                        Add or update the information provided by the candidate.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {DETAIL_FIELDS.map(({ key, label, type, pattern, maxLength, placeholder, title }) => (
                    <label key={key} className="block text-xs font-semibold text-slate-600">
                      {label}
                      <input
                        className={`${inputClass} ${key === "passport_number" || key === "pan_number" ? "uppercase" : ""
                          } ${fieldErrors[key] ? "border-rose-400 focus:border-rose-500 focus:ring-rose-100" : ""}`}
                        type={type || "text"}
                        pattern={pattern}
                        placeholder={placeholder}
                        title={title}
                        maxLength={maxLength ?? (key === "address" ? 500 : 150)}
                        value={details[key]}
                        onChange={(e) => updateDetail(key, e.target.value)}
                      />
                      {fieldErrors[key] && (
                        <span className="mt-1 block text-[11px] font-medium text-rose-700">
                          {fieldErrors[key]}
                        </span>
                      )}
                    </label>
                  ))}
                  <label className="block text-xs font-semibold text-slate-600">
                    Marital status
                    <select
                      className={`${inputClass} ${fieldErrors.marital_status ? "border-rose-400" : ""}`}
                      value={details.marital_status}
                      onChange={(e) => updateDetail("marital_status", e.target.value)}
                    >
                      <option value="">Not specified</option>
                      <option>Single</option>
                      <option>Married</option>
                      <option>Other</option>
                    </select>
                    {fieldErrors.marital_status && (
                      <span className="mt-1 block text-[11px] font-medium text-rose-700">
                        {fieldErrors.marital_status}
                      </span>
                    )}
                  </label>
                </div>

                <div className="mt-4 flex flex-wrap justify-end gap-2">
                  <button
                    type="submit"
                    className="rounded-lg bg-purple-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-purple-800 disabled:opacity-50"
                    disabled={working}
                  >
                    {working ? "Saving…" : "Save and continue"}
                  </button>
                  {false && allowedNext.has("Profile Confirmed") && (
                    <button
                      type="button"
                      className="rounded-lg bg-purple-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-purple-800 disabled:opacity-50"
                      disabled
                      onClick={saveAndConfirmProfile}
                    >
                      {isClosedExit ? "Reopen to Profile Confirmed" : "Mark Profile Confirmed"}
                    </button>
                  )}
                </div>
              </form>
            )}

            {activeStep === "Documents Pending" && canManage && (
              <section className="mb-5 rounded-xl border border-slate-200 p-4">
                <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-800">
                      Upload candidate documents
                    </h3>
                    <p className="mt-1 text-[10px] text-slate-500">
                      Upload or replace PDF, JPG, or PNG files (max 5 MB). Required documents are marked with *.
                    </p>
                  </div>
                </div>

                <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Upload progress ({REQUIRED_DOCS.filter((d) => !!candidate.documents?.[d]).length}/{REQUIRED_DOCS.length} required uploaded)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {DOCUMENT_LIST.filter((d) => d.required).map((doc) => {
                      const uploaded = !!candidate.documents?.[doc.type];
                      return (
                        <span
                          key={doc.type}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${uploaded ? "bg-blue-100 text-blue-800" : "border border-slate-200 bg-white text-slate-600"
                            }`}
                        >
                          {uploaded && <Check size={11} />}
                          {doc.label}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {DOCUMENT_LIST.map(({ type, label, required }) => {
                    const doc = candidate.documents?.[type];
                    return (
                      <div
                        key={type}
                        className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2.5"
                      >
                        <FileText className="shrink-0 text-slate-400" size={15} />
                        <div className="min-w-0 flex-1">
                          <strong className="block truncate text-[11px] font-semibold text-slate-700">
                            {label}
                            {required ? " *" : ""}
                          </strong>
                          <span
                            className={`mt-0.5 block text-[10px] ${doc?.status === "Verified"
                              ? "text-emerald-700"
                              : doc?.status === "Rejected"
                                ? "text-rose-700"
                                : "text-slate-500"
                              }`}
                          >
                            {doc ? `Uploaded (${doc.status})` : "Not uploaded"}
                            {doc?.reason ? ` · ${doc.reason}` : ""}
                          </span>
                        </div>
                        {doc && (
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-semibold text-slate-600 hover:text-purple-700 disabled:opacity-50"
                            title={`View ${label}`}
                            disabled={working}
                            onClick={() => void openDocumentBlob(type)}
                          >
                            <Eye size={13} />
                            View
                          </button>
                        )}
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-purple-200 bg-purple-50 px-2.5 py-1.5 text-[10px] font-semibold text-purple-800 hover:bg-purple-100 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
                          <Upload size={13} />
                          {doc ? "Replace" : "Upload"}
                          <input
                            className="sr-only"
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                            disabled={working}
                            onChange={(e) => {
                              uploadDocument(type, e.target.files?.[0]);
                              e.currentTarget.value = "";
                            }}
                          />
                        </label>
                      </div>
                    );
                  })}
                </div>

                {allowedNext.has("Documents Pending") && (
                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      className="rounded-lg bg-purple-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-purple-800 disabled:opacity-50"
                      disabled={!candidate.assigned_to || working}
                      onClick={() =>
                        void runAction(
                          () => candidateApi.changeStage(applicationId, { stage: "Documents Pending" }),
                          "Moved to Documents Pending",
                        )
                      }
                    >
                      Mark Documents Pending
                    </button>
                  </div>
                )}
              </section>
            )}

            {activeStep === "Documents Verified" && canManage && (
              <section className="mb-5 rounded-xl border border-slate-200 p-4">
                <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-800">
                      Verify candidate documents
                    </h3>
                    <p className="mt-1 text-[10px] text-slate-500">
                      View each uploaded document and mark it Verified or Reject with a reason. All 7 required documents must be verified.
                    </p>
                  </div>
                </div>

                <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Verification checklist ({REQUIRED_DOCS.filter((d) => candidate.documents?.[d]?.status === "Verified").length}/{REQUIRED_DOCS.length} verified)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {DOCUMENT_LIST.filter((d) => d.required).map((doc) => {
                      const status = candidate.documents?.[doc.type]?.status;
                      const ok = status === "Verified";
                      return (
                        <span
                          key={doc.type}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${ok ? "bg-emerald-100 text-emerald-800" : "border border-slate-200 bg-white text-slate-600"
                            }`}
                        >
                          {ok && <Check size={11} />}
                          {doc.label}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {DOCUMENT_LIST.map(({ type, label, required }) => {
                    const doc = candidate.documents?.[type];
                    return (
                      <div
                        key={type}
                        className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2.5"
                      >
                        <FileText className="shrink-0 text-slate-400" size={15} />
                        <div className="min-w-0 flex-1">
                          <strong className="block truncate text-[11px] font-semibold text-slate-700">
                            {label}
                            {required ? " *" : ""}
                          </strong>
                          <span
                            className={`mt-0.5 block text-[10px] ${doc?.status === "Verified"
                              ? "text-emerald-700"
                              : doc?.status === "Rejected"
                                ? "text-rose-700"
                                : "text-slate-500"
                              }`}
                          >
                            {doc?.status ?? "Not uploaded"}
                            {doc?.reason ? ` · ${doc.reason}` : ""}
                          </span>
                        </div>
                        {doc ? (
                          <>
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-semibold text-slate-600 hover:text-purple-700 disabled:opacity-50"
                              title={`View ${label}`}
                              disabled={working}
                              onClick={() => void openDocumentBlob(type)}
                            >
                              <Eye size={13} />
                              View
                            </button>
                            {doc.status !== "Verified" && (
                              <button
                                type="button"
                                className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                                title={`Verify ${label}`}
                                disabled={working}
                                onClick={() =>
                                  void runAction(
                                    () =>
                                      candidateApi.reviewDocument(applicationId, type, {
                                        status: "Verified",
                                      }),
                                    `${label} verified`,
                                  )
                                }
                              >
                                <Check size={13} />
                                Verify
                              </button>
                            )}
                            <button
                              type="button"
                              className="rounded-md border border-rose-200 bg-white px-2 py-1.5 text-[10px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                              disabled={working}
                              onClick={() => {
                                setReviewingDoc(type);
                                setReviewStatus("Rejected");
                                setReviewReason("");
                              }}
                            >
                              Reject
                            </button>
                          </>
                        ) : (
                          <span className="text-[10px] italic text-slate-400">
                            Upload in Documents Pending
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {reviewingDoc && (
                  <form
                    className="mt-3 grid gap-2 rounded-lg border border-purple-100 bg-purple-50/60 p-3 sm:grid-cols-[1fr_2fr_auto]"
                    onSubmit={submitReview}
                  >
                    <label className="text-[10px] font-semibold text-slate-600">
                      Review result
                      <select
                        className={`${inputClass} mt-1`}
                        value={reviewStatus}
                        onChange={(e) => setReviewStatus(e.target.value as "Verified" | "Rejected")}
                      >
                        <option>Verified</option>
                        <option>Rejected</option>
                      </select>
                    </label>
                    {reviewStatus === "Rejected" ? (
                      <label className="text-[10px] font-semibold text-slate-600">
                        Reason required
                        <input
                          className={inputClass}
                          required
                          maxLength={250}
                          value={reviewReason}
                          onChange={(e) => setReviewReason(e.target.value)}
                        />
                      </label>
                    ) : (
                      <div className="self-end pb-2 text-[10px] text-slate-500">
                        Mark this document as verified.
                      </div>
                    )}
                    <div className="flex items-end gap-2">
                      <button
                        type="submit"
                        className="rounded-lg bg-purple-700 px-3 py-2.5 text-[10px] font-semibold text-white hover:bg-purple-800 disabled:opacity-50"
                        disabled={working}
                      >
                        {working ? "Saving…" : "Save review"}
                      </button>
                      <button
                        type="button"
                        className="rounded-lg border border-slate-200 px-3 py-2.5 text-[10px] font-semibold text-slate-600 hover:bg-white"
                        onClick={() => setReviewingDoc(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {allowedNext.has("Documents Verified") && (
                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      className="rounded-lg bg-purple-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-purple-800 disabled:opacity-50"
                      disabled={!candidate.assigned_to || !requiredDocsVerified || working}
                      onClick={() =>
                        void runAction(
                          () => candidateApi.changeStage(applicationId, { stage: "Documents Verified" }),
                          "Moved to Documents Verified",
                        )
                      }
                    >
                      Mark Documents Verified
                    </button>
                  </div>
                )}
              </section>
            )}

            {(activeStep === "Interview" ||
              activeStep === "Selected" ||
              activeStep === "Visa Processing" ||
              activeStep === "Joined" ||
              isClosedExit) &&
              canManage && !isClosed && (
                <div className="mb-5 grid gap-5 lg:grid-cols-2">
                  <form
                    className="rounded-xl border border-slate-200 p-4"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const targetStage = activeStep as CandidateStageInput["stage"];
                      void runAction(async () => {
                        if (
                          targetStage === "Visa Processing" &&
                          details.passport_number.trim() &&
                          details.passport_expiry.trim()
                        ) {
                          await candidateApi.updateDetails(applicationId, {
                            passport_number: details.passport_number.trim(),
                            passport_expiry: details.passport_expiry.trim(),
                          });
                        }
                        return candidateApi.changeStage(applicationId, {
                          stage: targetStage,
                          interview_date: targetStage === "Interview" ? interviewDate : undefined,
                        });
                      }, `Moved to ${activeStep}`);
                    }}
                  >
                    <h3 className="text-xs font-semibold text-slate-800">
                      Stage action: {activeStep}
                    </h3>
                    {activeStep === "Interview" && (
                      <>
                        <label className="mt-3 block text-xs font-semibold text-slate-600">
                          Interview date <span className="text-rose-600">*</span>
                          <input
                            className={inputClass}
                            required
                            type="date"
                            value={interviewDate}
                            onChange={(e) => setInterviewDate(e.target.value)}
                          />
                        </label>
                        {currentStageIndex > PIPELINE_STAGES.indexOf("Interview") && (
                          <button
                            type="button"
                            className="mt-3 rounded-lg border border-purple-200 bg-purple-50 px-4 py-2.5 text-xs font-semibold text-purple-800 hover:bg-purple-100 disabled:opacity-50"
                            disabled={!interviewDate || working}
                            onClick={() =>
                              void runAction(
                                () => candidateApi.updateDetails(applicationId, { interview_date: interviewDate }),
                                "Interview date saved",
                              )
                            }
                          >
                            {working ? "Saving…" : "Save interview date"}
                          </button>
                        )}
                      </>
                    )}
                    {activeStep === "Selected" && (
                      <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                        Seats left:{" "}
                        {seatFilled ? (
                          <strong className="text-rose-700">Filled (0 seats left)</strong>
                        ) : (
                          <strong className="text-emerald-700">{job?.left ?? job?.remaining ?? "—"}</strong>
                        )}
                      </div>
                    )}
                    {activeStep === "Visa Processing" && (
                      <div className="mt-3 space-y-2 rounded-lg bg-slate-50 p-3">
                        <p className="text-[11px] font-medium text-slate-700">
                          Passport number and expiry (valid for 180+ more days) are required before Visa Processing.
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <label className="block text-[11px] font-semibold text-slate-600">
                            Passport number
                            <input
                              className={`${inputClass} uppercase`}
                              pattern="[A-Za-z][0-9]{7}"
                              maxLength={8}
                              placeholder="e.g. N1234567"
                              value={details.passport_number}
                              onChange={(e) => updateDetail("passport_number", e.target.value)}
                            />
                          </label>
                          <label className="block text-[11px] font-semibold text-slate-600">
                            Passport expiry
                            <input
                              className={inputClass}
                              type="date"
                              value={details.passport_expiry}
                              onChange={(e) => updateDetail("passport_expiry", e.target.value)}
                            />
                          </label>
                        </div>
                      </div>
                    )}
                    {!isClosedExit && allowedNext.has(activeStep) && (
                      <button
                        type="submit"
                        className="mt-3 rounded-lg bg-purple-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-purple-800 disabled:opacity-50"
                        disabled={
                          !candidate.assigned_to ||
                          working ||
                          (activeStep === "Interview" && !interviewDate) ||
                          (activeStep === "Selected" && seatFilled) ||
                          (activeStep === "Visa Processing" && !hasPassportForVisa)
                        }
                      >
                        {working ? "Saving…" : activeStep === "Selected" && seatFilled ? "Filled (No vacancy left)" : `Move to ${activeStep}`}
                      </button>
                    )}
                    {currentStage === "Joined" && activeStep === "Joined" && (
                      <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                        <Check size={14} />
                        Recruitment complete — Candidate has joined.
                      </p>
                    )}
                  </form>

                  <form
                    className="rounded-xl border border-slate-200 p-4"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (followUpDate) {
                        void runAction(
                          () => candidateApi.setFollowUp(applicationId, followUpDate),
                          "Follow-up saved",
                        );
                      }
                    }}
                  >
                    <h3 className="text-xs font-semibold text-slate-800">Follow-up reminder</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Set or update the next follow-up date.
                    </p>
                    <label className="mt-3 block text-xs font-semibold text-slate-600">
                      Follow-up date
                      <input
                        className={inputClass}
                        type="date"
                        required
                        value={followUpDate}
                        onChange={(e) => setFollowUpDate(e.target.value)}
                      />
                    </label>
                    <button
                      type="submit"
                      className="mt-3 rounded-lg border border-purple-200 bg-purple-50 px-4 py-2.5 text-xs font-semibold text-purple-800 hover:bg-purple-100 disabled:opacity-50"
                      disabled={!followUpDate || working}
                    >
                      {working ? "Saving…" : "Save reminder"}
                    </button>
                  </form>
                </div>
              )}

            {canManage && (!isClosed || (isAdmin && allowedNext.has("Withdrawn")) || (isAdmin && isClosedExit)) && (
              <div className="mb-5 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3">
                {confirmExit ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-rose-800">
                      Confirm marking this candidate as {confirmExit}?
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        className="rounded-lg bg-rose-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
                        disabled={working}
                        onClick={() => {
                          const target = confirmExit;
                          setConfirmExit("");
                          void runAction(
                            () => candidateApi.changeStage(applicationId, { stage: target }),
                            `Marked as ${target}`,
                          );
                        }}
                      >
                        Yes, mark {confirmExit}
                      </button>
                      <button
                        type="button"
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        onClick={() => setConfirmExit("")}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {!isClosed && (
                        <>
                          <button
                            type="button"
                            className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                            disabled={!candidate.assigned_to || working}
                            onClick={() => setConfirmExit("Rejected")}
                          >
                            Mark Rejected
                          </button>
                          <button
                            type="button"
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                            disabled={!candidate.assigned_to || working}
                            onClick={() => setConfirmExit("Withdrawn")}
                          >
                            Mark Withdrawn
                          </button>
                        </>
                      )}
                      {isAdmin && currentStage === "Joined" && (
                        <button
                          type="button"
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                          disabled={working}
                          onClick={() => setConfirmExit("Withdrawn")}
                        >
                          Mark Withdrawn (Free seat)
                        </button>
                      )}
                      {isAdmin && isClosedExit && (
                        <button
                          type="button"
                          className="rounded-lg border border-purple-200 bg-purple-50 px-3 py-1.5 text-[11px] font-semibold text-purple-800 hover:bg-purple-100 disabled:opacity-50"
                          disabled={working}
                          onClick={() =>
                            void runAction(
                              () => candidateApi.changeStage(applicationId, { stage: "Profile Confirmed" }),
                              "Reopened to Profile Confirmed",
                            )
                          }
                        >
                          Reopen to Profile Confirmed
                        </button>
                      )}
                    </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <section className="mt-2 rounded-xl border border-slate-200 p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-800">Timeline</h3>
                <span className="text-[10px] font-semibold text-slate-500">Total days: {totalDays}</span>
              </div>
              {timeline.length ? (
                <ol className="grid gap-2 sm:grid-cols-2">
                  {timeline.map((entry, index) => (
                    <li key={`${entry.at}-${entry.action}-${index}`} className="rounded-lg bg-slate-50 px-3 py-2">
                      <strong className="block text-[10px] font-medium text-slate-700">{entry.action}</strong>
                      <span className="mt-1 block text-[9px] text-slate-500">
                        {formatDateTime(entry.at)} - {entry.by || "—"}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-[10px] text-slate-500">No timeline activity recorded.</p>
              )}
            </section>

            {candidate.history && candidate.history.length > 0 && (
              <section className="hidden rounded-xl border border-slate-200 p-4">
                <h3 className="text-xs font-semibold text-slate-800">Recent activity</h3>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {candidate.history
                    .slice(-6)
                    .reverse()
                    .map((entry, index) => (
                      <li key={`${entry.at}-${index}`} className="rounded-lg bg-slate-50 px-3 py-2">
                        <strong className="block text-[10px] font-medium text-slate-700">
                          {entry.action}
                        </strong>
                        <span className="mt-1 block text-[9px] text-slate-500">
                          {entry.by} · {entry.at ? new Date(entry.at).toLocaleString() : ""}
                        </span>
                      </li>
                    ))}
                </ul>
              </section>
            )}
          </>
        )}
      </section>
    </div>
  );
}

