import { useEffect, useState, type FormEvent } from "react";
import { LoaderCircle, X } from "lucide-react";
import { api } from "../../shared/api/client";
import type { CandidateIntakeInput, Employee, Job, Profile } from "../../shared/types";

interface Props {
  profile: Profile;
  onClose: () => void;
  onCreated: (applicationId: string) => void;
}

type Values = Omit<CandidateIntakeInput, "referred_by">;
type ReferrerType = CandidateIntakeInput["referred_by"]["type"];

const socialMediaOptions = [
  "Instagram",
  "Facebook",
  "LinkedIn",
  "YouTube",
  "WhatsApp",
  "Telegram",
  "Other",
];

const inputClass = "mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-purple-400 focus:ring-4 focus:ring-purple-100";

function localDate(offsetYears: number): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() + offsetYears);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function CandidateIntakeDialog({ profile, onClose, onCreated }: Props) {
  const [values, setValues] = useState<Values>({
    job_id: "",
    name: "",
    father_name: "",
    mobile: "",
    email: "",
    date_of_birth: "",
    gender: "Male",
    experience: "",
    qualification: "",
    notes: "",
  });
  const [referrerType, setReferrerType] = useState<ReferrerType>("Direct");
  const [referrerEmpId, setReferrerEmpId] = useState("");
  const [referrerName, setReferrerName] = useState("");
  const [referrerMobile, setReferrerMobile] = useState("");
  const [socialPlatform, setSocialPlatform] = useState("Instagram");
  const [socialOther, setSocialOther] = useState("");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobsError, setJobsError] = useState("");
  const [jobLoadAttempt, setJobLoadAttempt] = useState(0);
  const [staff, setStaff] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setJobsError("");
    api.jobs({ status: "Open", page: 1, limit: 100 }).then((result) => {
      if (active) {
        setJobs(result.items);
        setValues((current) => ({ ...current, job_id: current.job_id || result.items[0]?.job_id || "" }));
      }
    }).catch((cause: unknown) => {
      if (active) setJobsError(cause instanceof Error ? cause.message : "Could not load open opportunities");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [jobLoadAttempt]);

  useEffect(() => {
    if (profile.role !== "admin" || !["Employee", "Counsellor"].includes(referrerType)) {
      setStaff([]);
      return;
    }
    let active = true;
    const role = referrerType.toLowerCase() as "employee" | "counsellor";
    api.employees({ status: "active", role, page: 1, limit: 100 }).then((result) => {
      if (active) setStaff(result.items);
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Could not load active team members");
    });
    return () => { active = false; };
  }, [profile.role, referrerType]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  function update<K extends keyof Values>(key: K, value: Values[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || jobs.length === 0) return;
    setSaving(true);
    setError("");
    const referredBy: CandidateIntakeInput["referred_by"] = { type: referrerType };
    if (referrerType === "Employee" || referrerType === "Counsellor") {
      referredBy.emp_id = referrerEmpId.trim().toUpperCase();
    } else if (referrerType === "Candidate") {
      if (referrerName.trim()) referredBy.name = referrerName.trim();
      referredBy.mobile = referrerMobile.trim();
    } else if (referrerType === "External") {
      referredBy.name = referrerName.trim();
      referredBy.mobile = referrerMobile.trim();
    } else if (referrerType === "Social Media") {
      referredBy.name = socialPlatform === "Other" ? socialOther.trim() : socialPlatform;
    }
    const payload: CandidateIntakeInput = {
      ...values,
      father_name: values.father_name?.trim() || undefined,
      notes: values.notes?.trim() || undefined,
      referred_by: referredBy,
    };
    try {
      const result = await api.createCandidate(payload);
      onCreated(result.application_id);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create candidate");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="candidate-intake-title">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div><p className="mb-1 text-[10px] font-bold tracking-[.18em] text-purple-700">CANDIDATE INTAKE</p><h2 id="candidate-intake-title" className="font-serif text-2xl text-slate-900">Add a candidate</h2><p className="mt-1 text-xs text-slate-500">Enter the candidate’s details and referral source.</p></div>
          <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" type="button" aria-label="Close" onClick={onClose}><X size={19} /></button>
        </div>
        <form onSubmit={(event) => void submit(event)}>
              <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-slate-600 sm:col-span-2">Opportunity <span className="text-rose-600">*</span>
                  <select className={inputClass} required disabled={loading || jobs.length === 0} value={values.job_id} onChange={(event) => update("job_id", event.target.value)}>
                    <option value="">{loading ? "Loading open opportunities…" : jobs.length ? "Select an open opportunity" : "No open opportunities available"}</option>
                    {jobs.map((job) => <option key={job.job_id} value={job.job_id}>{job.job_id} · {job.name} — {job.country}</option>)}
                  </select>
                  {jobsError && <span className="mt-1 flex items-center gap-2 text-[10px] font-normal text-rose-700">{jobsError}<button type="button" className="font-semibold underline" onClick={() => setJobLoadAttempt((attempt) => attempt + 1)}>Try again</button></span>}
                  {!loading && !jobsError && jobs.length === 0 && <span className="mt-1 block text-[10px] font-normal text-amber-800">Create or reopen a job listing before adding a candidate.</span>}
                </label>
                <label className="block text-xs font-semibold text-slate-600">Candidate name <span className="text-rose-600">*</span><input className={inputClass} autoComplete="name" maxLength={100} required value={values.name} onChange={(event) => update("name", event.target.value)} /></label>
                <label className="block text-xs font-semibold text-slate-600">Father name<input className={inputClass} maxLength={100} value={values.father_name ?? ""} onChange={(event) => update("father_name", event.target.value)} /></label>
                <label className="block text-xs font-semibold text-slate-600">Mobile number <span className="text-rose-600">*</span><input className={inputClass} type="tel" autoComplete="tel" maxLength={20} required value={values.mobile} onChange={(event) => update("mobile", event.target.value)} /></label>
                <label className="block text-xs font-semibold text-slate-600">Email <span className="text-rose-600">*</span><input className={inputClass} type="email" autoComplete="email" maxLength={254} required value={values.email} onChange={(event) => update("email", event.target.value)} /></label>
                <label className="block text-xs font-semibold text-slate-600">Date of birth <span className="text-rose-600">*</span><input className={inputClass} type="date" min={localDate(-70)} max={localDate(-18)} required value={values.date_of_birth} onChange={(event) => update("date_of_birth", event.target.value)} /></label>
                <label className="block text-xs font-semibold text-slate-600">Gender <span className="text-rose-600">*</span><select className={inputClass} value={values.gender} onChange={(event) => update("gender", event.target.value as Values["gender"])}><option>Male</option><option>Female</option><option>Other</option></select></label>
                <label className="block text-xs font-semibold text-slate-600">Experience <span className="text-rose-600">*</span><input className={inputClass} maxLength={150} required value={values.experience} onChange={(event) => update("experience", event.target.value)} /></label>
                <label className="block text-xs font-semibold text-slate-600">Qualification <span className="text-rose-600">*</span><input className={inputClass} maxLength={150} required value={values.qualification} onChange={(event) => update("qualification", event.target.value)} /></label>
                <label className="block text-xs font-semibold text-slate-600">Referred by <span className="text-rose-600">*</span><select className={inputClass} value={referrerType} onChange={(event) => { setReferrerType(event.target.value as ReferrerType); setReferrerEmpId(""); setReferrerMobile(""); setReferrerName(""); setSocialPlatform("Instagram"); setSocialOther(""); }}><option>Direct</option><option>Employee</option><option>Counsellor</option><option>Candidate</option><option>External</option><option>Social Media</option></select></label>
                {(referrerType === "Employee" || referrerType === "Counsellor") && (profile.role === "admin" ?
                  <label className="block text-xs font-semibold text-slate-600">Team member <span className="text-rose-600">*</span><select className={inputClass} required value={referrerEmpId} onChange={(event) => setReferrerEmpId(event.target.value)}><option value="">Select an active {referrerType.toLowerCase()}</option>{staff.map((member) => <option key={member.id} value={member.emp_id}>{member.name} · {member.emp_id}</option>)}</select></label> :
                  <label className="block text-xs font-semibold text-slate-600">Referrer employee ID <span className="text-rose-600">*</span><input className={inputClass} maxLength={12} required value={referrerEmpId} onChange={(event) => setReferrerEmpId(event.target.value)} /></label>)}
                {referrerType === "Candidate" && <><label className="block text-xs font-semibold text-slate-600">Referring candidate name<input className={inputClass} maxLength={100} value={referrerName} onChange={(event) => setReferrerName(event.target.value)} /></label><label className="block text-xs font-semibold text-slate-600">Referring candidate mobile <span className="text-rose-600">*</span><input className={inputClass} type="tel" maxLength={20} required value={referrerMobile} onChange={(event) => setReferrerMobile(event.target.value)} /></label></>}
                {referrerType === "External" && <><label className="block text-xs font-semibold text-slate-600">Referrer name <span className="text-rose-600">*</span><input className={inputClass} maxLength={100} required value={referrerName} onChange={(event) => setReferrerName(event.target.value)} /></label><label className="block text-xs font-semibold text-slate-600">Referrer mobile <span className="text-rose-600">*</span><input className={inputClass} type="tel" maxLength={20} required value={referrerMobile} onChange={(event) => setReferrerMobile(event.target.value)} /></label></>}
                {referrerType === "Social Media" && <><label className="block text-xs font-semibold text-slate-600">Social media page <span className="text-rose-600">*</span><select className={inputClass} value={socialPlatform} onChange={(event) => setSocialPlatform(event.target.value)}>{socialMediaOptions.map((item) => <option key={item}>{item}</option>)}</select></label>{socialPlatform === "Other" && <label className="block text-xs font-semibold text-slate-600">Platform / page name <span className="text-rose-600">*</span><input className={inputClass} maxLength={100} required value={socialOther} onChange={(event) => setSocialOther(event.target.value)} /></label>}</>}
                <label className="block text-xs font-semibold text-slate-600 sm:col-span-2">Intake notes<textarea className={`${inputClass} min-h-20 resize-y`} maxLength={500} value={values.notes ?? ""} onChange={(event) => update("notes", event.target.value)} /></label>
              </div>
              {error && <p role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">{error}</p>}
              <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50" onClick={onClose}>Cancel</button>
                <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-purple-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-purple-800 disabled:opacity-60" disabled={saving || loading || jobs.length === 0}>{saving && <LoaderCircle className="animate-spin" size={15} />}{saving ? "Saving…" : "Add candidate"}</button>
              </div>
        </form>
      </section>
    </div>
  );
}
