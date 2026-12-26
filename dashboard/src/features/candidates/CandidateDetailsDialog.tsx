import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, Download, FileText, LoaderCircle, Upload, X } from "lucide-react";
import { api } from "../../shared/api/client";
import type {
  Candidate,
  CandidateDetailsInput,
  CandidateDocumentType,
  CandidateStageInput,
  Employee,
  Profile,
} from "../../shared/types";

interface Props {
  applicationId: string;
  profile: Profile;
  onClose: () => void;
  onChanged: () => Promise<void>;
  notify: (message: string, kind?: "success" | "error") => void;
}

type DetailValues = Record<keyof Omit<CandidateDetailsInput, "consent">, string>;
type StageValue = CandidateStageInput["stage"] | "";

const stages: CandidateStageInput["stage"][] = [
  "Profile Confirmed",
  "Documents Pending",
  "Documents Verified",
  "Interview",
  "Selected",
  "Visa Processing",
  "Joined",
  "Rejected",
  "Withdrawn",
];
const documentList: Array<{ type: CandidateDocumentType; label: string; required?: boolean }> = [
  { type: "passport_front", label: "Passport front", required: true },
  { type: "passport_back", label: "Passport back", required: true },
  { type: "photo", label: "Photo", required: true },
  { type: "resume", label: "Resume", required: true },
  { type: "education", label: "Education certificates", required: true },
  { type: "experience_letter", label: "Experience letter" },
  { type: "driving_licence", label: "Driving licence" },
  { type: "police_clearance", label: "Police clearance" },
  { type: "medical_report", label: "Medical report" },
  { type: "attestation", label: "Attestation" },
];
const detailFields: Array<{ key: keyof DetailValues; label: string; type?: string }> = [
  { key: "passport_number", label: "Passport number" },
  { key: "passport_expiry", label: "Passport expiry", type: "date" },
  { key: "current_location", label: "Current location" },
  { key: "address", label: "Address" },
  { key: "emergency_name", label: "Emergency contact name" },
  { key: "emergency_mobile", label: "Emergency contact mobile", type: "tel" },
  { key: "overseas_experience", label: "Overseas experience" },
  { key: "languages", label: "Languages" },
  { key: "expected_salary", label: "Expected salary" },
  { key: "available_from", label: "Available from", type: "date" },
  { key: "call_notes", label: "Call notes" },
];
const inputClass = "mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-purple-400 focus:ring-4 focus:ring-purple-100";
const initialDetails: DetailValues = {
  passport_number: "",
  passport_expiry: "",
  address: "",
  current_location: "",
  marital_status: "",
  emergency_name: "",
  emergency_mobile: "",
  overseas_experience: "",
  languages: "",
  expected_salary: "",
  available_from: "",
  call_notes: "",
};

function dateValue(value?: string): string {
  return value?.slice(0, 10) ?? "";
}

export default function CandidateDetailsDialog({ applicationId, profile, onClose, onChanged, notify }: Props) {
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [counsellors, setCounsellors] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [details, setDetails] = useState<DetailValues>(initialDetails);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [stage, setStage] = useState<StageValue>("");
  const [interviewDate, setInterviewDate] = useState("");
  const [stageNotes, setStageNotes] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [assignee, setAssignee] = useState("");
  const [reviewingDoc, setReviewingDoc] = useState<CandidateDocumentType | null>(null);
  const [reviewStatus, setReviewStatus] = useState<"Verified" | "Rejected">("Verified");
  const [reviewReason, setReviewReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await api.candidate(applicationId);
      setCandidate(result);
      setDetails({
        passport_number: result.passport_number ?? "",
        passport_expiry: dateValue(result.passport_expiry),
        address: result.address ?? "",
        current_location: result.current_location ?? "",
        marital_status: result.marital_status ?? "",
        emergency_name: result.emergency_name ?? "",
        emergency_mobile: result.emergency_mobile ?? "",
        overseas_experience: result.overseas_experience ?? "",
        languages: result.languages ?? "",
        expected_salary: result.expected_salary ?? "",
        available_from: dateValue(result.available_from),
        call_notes: result.call_notes ?? "",
      });
      setConsentAccepted(!!result.consent_at);
      setStage("");
      setInterviewDate(dateValue(result.interview_date));
      setFollowUpDate(dateValue(result.follow_up_date));
      setAssignee(result.assigned_to?.emp_id ?? "");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load candidate details");
    } finally {
      setLoading(false);
    }
  }, [applicationId]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !working) onClose();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose, working]);

  useEffect(() => {
    if (profile.role !== "admin") return;
    let active = true;
    api.employees({ status: "active", role: "counsellor", page: 1, limit: 100 }).then((result) => {
      if (active) setCounsellors(result.items);
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Could not load active counsellors");
    });
    return () => { active = false; };
  }, [profile.role]);

  async function runAction(action: () => Promise<{ message: string }>, successMessage: string) {
    setWorking(true);
    setError("");
    try {
      const result = await action();
      notify(result.message || successMessage);
      await load();
      await onChanged();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : successMessage;
      setError(message);
      notify(message, "error");
    } finally {
      setWorking(false);
    }
  }

  function updateDetail(key: keyof DetailValues, value: string) {
    setDetails((current) => ({ ...current, [key]: value }));
  }

  function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const optional = (value: string) => value.trim() || null;
    const data: CandidateDetailsInput = {
      consent: consentAccepted ? true : undefined,
      passport_number: optional(details.passport_number),
      passport_expiry: optional(details.passport_expiry),
      address: optional(details.address),
      current_location: optional(details.current_location),
      marital_status: details.marital_status ? details.marital_status as "Single" | "Married" | "Other" : null,
      emergency_name: optional(details.emergency_name),
      emergency_mobile: optional(details.emergency_mobile),
      overseas_experience: optional(details.overseas_experience),
      languages: optional(details.languages),
      expected_salary: optional(details.expected_salary),
      available_from: optional(details.available_from),
      call_notes: optional(details.call_notes),
    };
    void runAction(
      () => api.updateCandidateDetails(applicationId, data),
      "Candidate details saved",
    );
  }

  function saveStage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stage) return;
    const data: CandidateStageInput = {
      stage,
      interview_date: stage === "Interview" ? interviewDate : undefined,
      notes: stageNotes.trim() || undefined,
    };
    void runAction(() => api.updateCandidateStage(applicationId, data), "Candidate stage updated");
  }

  function uploadDocument(docType: CandidateDocumentType, file?: File) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError("Documents must be 5 MB or smaller.");
      return;
    }
    void runAction(
      () => api.uploadCandidateDocument(applicationId, docType, file),
      "Document uploaded",
    );
  }

  async function downloadDocument(docType: CandidateDocumentType) {
    setWorking(true);
    setError("");
    try {
      await api.downloadCandidateDocument(applicationId, docType);
      notify("Document downloaded");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not download document";
      setError(message);
      notify(message, "error");
    } finally {
      setWorking(false);
    }
  }

  function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reviewingDoc) return;
    void runAction(
      () => api.reviewCandidateDocument(applicationId, reviewingDoc, {
        status: reviewStatus,
        reason: reviewStatus === "Rejected" ? reviewReason.trim() : undefined,
      }),
      `Document ${reviewStatus.toLowerCase()}`,
    );
    setReviewingDoc(null);
    setReviewReason("");
  }

  if (loading && !candidate) {
    return <div className="fixed inset-0 z-50 grid place-items-end bg-slate-950/50 p-0 backdrop-blur-sm sm:place-items-center sm:p-5"><div className="flex min-h-40 w-full max-w-3xl items-center justify-center gap-2 rounded-t-2xl bg-white text-xs text-slate-500 sm:rounded-2xl"><LoaderCircle className="animate-spin" size={17} />Loading candidate…</div></div>;
  }

  const canManage = profile.role === "admin" || profile.role === "counsellor";
  const consentRecorded = !!candidate?.consent_at;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !working) onClose();
    }}>
      <section className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="candidate-detail-title">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div><p className="mb-1 text-[10px] font-bold tracking-[.18em] text-purple-700">{candidate?.application_id ?? applicationId} · {candidate?.job_id ?? ""}</p><h2 id="candidate-detail-title" className="font-serif text-2xl text-slate-900">{candidate?.name ?? "Candidate details"}</h2><p className="mt-1 text-xs text-slate-500">{candidate?.job_name ?? "Candidate record"} · {candidate?.stage ?? ""}</p></div>
          <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50" type="button" aria-label="Close" disabled={working} onClick={onClose}><X size={19} /></button>
        </div>
        {error && <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">{error}<button className="shrink-0 font-semibold underline" onClick={() => void load()}>Refresh</button></div>}
        {!candidate ? <div className="py-10 text-center text-xs text-slate-500">Candidate record unavailable.</div> : <>
          <div className="mb-5 grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-4">
            {[["Mobile", candidate.mobile || "Not available"], ["Email", candidate.email || "Not available"], ["Referred by", candidate.referred_by?.name || candidate.referred_by?.type || "—"], ["Assigned counsellor", candidate.assigned_to?.name || "Unassigned"]].map(([label, value]) => <div key={label} className="min-w-0"><span className="block text-[10px] text-slate-500">{label}</span><strong className="mt-1 block truncate text-xs font-semibold text-slate-800">{value}</strong></div>)}
          </div>

          {profile.role === "admin" && <form className="mb-5 rounded-xl border border-slate-200 p-4" onSubmit={(event) => { event.preventDefault(); if (assignee) void runAction(() => api.assignCandidate(applicationId, assignee), "Counsellor assigned"); }}>
            <h3 className="text-xs font-semibold text-slate-800">Counsellor assignment</h3>
            {counsellors.length === 0 ? <p className="mt-2 text-xs leading-5 text-slate-500">No active counsellors are available to assign.</p> : <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <select className={`${inputClass} mt-0 min-w-0 flex-1`} aria-label="Assign counsellor" value={assignee} onChange={(event) => setAssignee(event.target.value)}><option value="">Select a counsellor</option>{counsellors.map((member) => <option key={member.id} value={member.emp_id}>{member.name} · {member.emp_id}</option>)}</select>
              <button className="rounded-lg bg-purple-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-purple-800 disabled:opacity-50" disabled={!assignee || working}>{working ? "Saving…" : "Assign"}</button>
            </div>}
          </form>}

          {canManage && <div className="mb-5 grid gap-5 lg:grid-cols-2">
            <form className="rounded-xl border border-slate-200 p-4" onSubmit={saveStage}>
              <h3 className="text-xs font-semibold text-slate-800">Recruitment stage</h3>
              {!candidate.assigned_to && <p className="mt-2 text-xs leading-5 text-amber-800">Assign a counsellor before advancing this candidate.</p>}
              <label className="mt-3 block text-xs font-semibold text-slate-600">Move to<select className={inputClass} required value={stage} onChange={(event) => setStage(event.target.value as StageValue)}><option value="">Select a stage</option>{stages.map((value) => <option key={value}>{value}</option>)}</select></label>
              {stage === "Interview" && <label className="mt-3 block text-xs font-semibold text-slate-600">Interview date<input className={inputClass} required type="date" value={interviewDate} onChange={(event) => setInterviewDate(event.target.value)} /></label>}
              <label className="mt-3 block text-xs font-semibold text-slate-600">Update notes<textarea className={`${inputClass} min-h-16 resize-y`} maxLength={500} value={stageNotes} onChange={(event) => setStageNotes(event.target.value)} /></label>
              <button className="mt-3 rounded-lg bg-purple-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-purple-800 disabled:opacity-50" disabled={!stage || !candidate.assigned_to || working}>{working ? "Saving…" : "Update stage"}</button>
            </form>
            {profile.role !== "employee" && <form className="rounded-xl border border-slate-200 p-4" onSubmit={(event) => { event.preventDefault(); if (followUpDate) void runAction(() => api.setCandidateFollowUp(applicationId, followUpDate), "Follow-up saved"); }}>
              <h3 className="text-xs font-semibold text-slate-800">Follow-up reminder</h3>
              <p className="mt-1 text-xs text-slate-500">Set or update the next follow-up date.</p>
              <label className="mt-3 block text-xs font-semibold text-slate-600">Follow-up date<input className={inputClass} type="date" required value={followUpDate} onChange={(event) => setFollowUpDate(event.target.value)} /></label>
              <button className="mt-3 rounded-lg border border-purple-200 bg-purple-50 px-4 py-2.5 text-xs font-semibold text-purple-800 hover:bg-purple-100 disabled:opacity-50" disabled={!followUpDate || working}>{working ? "Saving…" : "Save reminder"}</button>
            </form>}
          </div>}

          {canManage && <form className="mb-5 rounded-xl border border-slate-200 p-4" onSubmit={saveDetails}>
            <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-center"><div><h3 className="text-xs font-semibold text-slate-800">Candidate details & consent</h3><p className="mt-1 text-[10px] leading-4 text-slate-500">Consent is required before storing profile details or documents.</p></div><label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700"><input type="checkbox" checked={consentAccepted} disabled={consentRecorded} onChange={(event) => setConsentAccepted(event.target.checked)} />Consent obtained from candidate</label></div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {detailFields.map(({ key, label, type }) => <label key={key} className="block text-xs font-semibold text-slate-600">{label}<input className={inputClass} type={type ?? "text"} maxLength={key === "address" || key === "call_notes" ? 500 : 150} value={details[key]} onChange={(event) => updateDetail(key, event.target.value)} /></label>)}
              <label className="block text-xs font-semibold text-slate-600">Marital status<select className={inputClass} value={details.marital_status} onChange={(event) => updateDetail("marital_status", event.target.value)}><option value="">Not specified</option><option>Single</option><option>Married</option><option>Other</option></select></label>
            </div>
            <div className="mt-4 flex justify-end"><button className="rounded-lg border border-purple-200 bg-purple-50 px-4 py-2.5 text-xs font-semibold text-purple-800 hover:bg-purple-100 disabled:opacity-50" disabled={!consentAccepted || working}>{working ? "Saving…" : "Save candidate details"}</button></div>
          </form>}

          {canManage && <section className="mb-5 rounded-xl border border-slate-200 p-4">
            <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-end"><div><h3 className="text-xs font-semibold text-slate-800">Candidate documents</h3><p className="mt-1 text-[10px] text-slate-500">PDF, JPG or PNG · maximum 5 MB. Required: passport, photo, resume and education.</p></div>{!consentRecorded && <span className="text-[10px] font-medium text-amber-800">{consentAccepted ? "Save consent before uploading documents." : "Record consent to upload documents."}</span>}</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {documentList.map(({ type, label, required }) => {
                const document = candidate.documents?.[type];
                return <div key={type} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2.5">
                  <FileText className="shrink-0 text-slate-400" size={15} />
                  <div className="min-w-0 flex-1"><strong className="block truncate text-[11px] font-semibold text-slate-700">{label}{required ? " *" : ""}</strong><span className={`mt-0.5 block text-[10px] ${document?.status === "Verified" ? "text-emerald-700" : document?.status === "Rejected" ? "text-rose-700" : "text-slate-500"}`}>{document?.status ?? "Not uploaded"}{document?.reason ? ` · ${document.reason}` : ""}</span></div>
                  {document && <button type="button" className="rounded-md border border-slate-200 bg-white p-2 text-slate-600 hover:text-purple-700 disabled:opacity-50" title={`Download ${label}`} aria-label={`Download ${label}`} disabled={working} onClick={() => void downloadDocument(type)}><Download size={14} /></button>}
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-semibold text-slate-600 hover:border-purple-200 hover:text-purple-700 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50"><Upload size={13} />{document ? "Replace" : "Upload"}<input className="sr-only" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" disabled={!consentRecorded || working} onChange={(event) => { uploadDocument(type, event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
                  {document && <button type="button" className="rounded-md p-1.5 text-emerald-700 hover:bg-emerald-50 disabled:opacity-50" title="Verify document" aria-label={`Verify ${label}`} disabled={working} onClick={() => { setReviewingDoc(type); setReviewStatus("Verified"); setReviewReason(""); }}><Check size={15} /></button>}
                  {document && <button type="button" className="text-[10px] font-semibold text-rose-700 hover:underline disabled:opacity-50" disabled={working} onClick={() => { setReviewingDoc(type); setReviewStatus("Rejected"); setReviewReason(""); }}>Reject</button>}
                </div>;
              })}
            </div>
            {reviewingDoc && <form className="mt-3 grid gap-2 rounded-lg border border-purple-100 bg-purple-50/60 p-3 sm:grid-cols-[1fr_2fr_auto]" onSubmit={submitReview}>
              <label className="text-[10px] font-semibold text-slate-600">Review result<select className={`${inputClass} mt-1`} value={reviewStatus} onChange={(event) => setReviewStatus(event.target.value as "Verified" | "Rejected")}><option>Verified</option><option>Rejected</option></select></label>
              {reviewStatus === "Rejected" ? <label className="text-[10px] font-semibold text-slate-600">Reason required<input className={inputClass} required maxLength={250} value={reviewReason} onChange={(event) => setReviewReason(event.target.value)} /></label> : <div className="self-end pb-2 text-[10px] text-slate-500">Mark this document as verified.</div>}
              <div className="flex items-end gap-2"><button className="rounded-lg bg-purple-700 px-3 py-2.5 text-[10px] font-semibold text-white hover:bg-purple-800 disabled:opacity-50" disabled={working}>{working ? "Saving…" : "Save review"}</button><button type="button" className="rounded-lg border border-slate-200 px-3 py-2.5 text-[10px] font-semibold text-slate-600 hover:bg-white" onClick={() => setReviewingDoc(null)}>Cancel</button></div>
            </form>}
          </section>}

          {candidate.history && candidate.history.length > 0 && <section className="rounded-xl border border-slate-200 p-4"><h3 className="text-xs font-semibold text-slate-800">Recent activity</h3><ul className="mt-3 grid gap-2 sm:grid-cols-2">{candidate.history.slice(-6).reverse().map((entry, index) => <li key={`${entry.at}-${index}`} className="rounded-lg bg-slate-50 px-3 py-2"><strong className="block text-[10px] font-medium text-slate-700">{entry.action}</strong><span className="mt-1 block text-[9px] text-slate-500">{entry.by} · {entry.at ? new Date(entry.at).toLocaleString() : ""}</span></li>)}</ul></section>}
        </>}
        {candidate && profile.role === "employee" && <p className="mt-4 text-[10px] text-slate-500">Candidate profile details are read-only for your role.</p>}
      </section>
    </div>
  );
}
