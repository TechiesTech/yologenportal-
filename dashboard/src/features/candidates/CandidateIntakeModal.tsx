import { useEffect, useState, type FormEvent } from "react";
import { LoaderCircle, X } from "lucide-react";
import type {
  CandidateIntakeInput,
  CandidateReferrer,
  Employee,
  Job,
  Profile,
} from "../../shared/types";
import { candidateApi } from "./candidateApi";
import { SOCIAL_MEDIA_OPTIONS } from "./candidateConstants";

interface Props {
  profile: Profile;
  initialJobId?: string;
  onClose: () => void;
  onCreated: (applicationId: string) => void;
}

type ReferrerType = CandidateReferrer["type"];
type IntakeFormValues = {
  job_id: string;
  name: string;
  father_name: string;
  mobile: string;
  email: string;
  date_of_birth: string;
  gender: "Male" | "Female" | "Other";
  experience: string;
  qualification: string;
  notes: string;
};

const inputClass =
  "mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-purple-400 focus:ring-4 focus:ring-purple-100";

function localDate(offsetYears: number): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() + offsetYears);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function CandidateIntakeModal({
  profile,
  initialJobId = "",
  onClose,
  onCreated,
}: Props) {
  const [urlJobId] = useState(() => {
    if (initialJobId) return initialJobId.trim().toUpperCase();
    const param = new URLSearchParams(window.location.search).get("job_id");
    return param ? param.trim().toUpperCase() : "";
  });

  const [values, setValues] = useState<IntakeFormValues>({
    job_id: urlJobId,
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
  const [referMyself, setReferMyself] = useState(false);
  const [referrerEmpId, setReferrerEmpId] = useState("");
  const [referrerName, setReferrerName] = useState("");
  const [referrerMobile, setReferrerMobile] = useState("");
  const [socialPlatform, setSocialPlatform] = useState("Instagram");
  const [socialOther, setSocialOther] = useState("");

  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [staff, setStaff] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [jobsError, setJobsError] = useState("");
  const [reviewMode, setReviewMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadJobs() {
      setLoading(true);
      setJobsError("");
      try {
        if (urlJobId) {
          const job = await candidateApi.getJob(urlJobId);
          if (active) {
            setSelectedJob(job);
            setValues((cur) => ({ ...cur, job_id: job.job_id }));
          }
        } else {
          const result = await candidateApi.listOpenJobs();
          if (active) {
            setJobs(result.items || []);
            const first = result.items?.[0];
            if (first) {
              setSelectedJob(first);
              setValues((cur) => ({ ...cur, job_id: cur.job_id || first.job_id }));
            }
          }
        }
      } catch (cause) {
        if (active) {
          setJobsError(cause instanceof Error ? cause.message : "Could not load opportunity");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadJobs();
    return () => {
      active = false;
    };
  }, [urlJobId]);

  useEffect(() => {
    if (
      profile.role !== "admin" ||
      (referrerType !== "Employee" && referrerType !== "Counsellor") ||
      referMyself
    ) {
      setStaff([]);
      return;
    }
    let active = true;
    const role = referrerType.toLowerCase() as "employee" | "counsellor";
    candidateApi
      .listActiveEmployees(role)
      .then((result) => {
        if (active) setStaff(result.items || []);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not load active team members");
        }
      });
    return () => {
      active = false;
    };
  }, [profile.role, referrerType, referMyself]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, saving]);

  function update<K extends keyof IntakeFormValues>(key: K, value: IntakeFormValues[K]) {
    setValues((cur) => ({ ...cur, [key]: value }));
  }

  async function handleJobChange(jobId: string) {
    update("job_id", jobId);
    if (!jobId) {
      setSelectedJob(null);
      return;
    }
    try {
      const job = await candidateApi.getJob(jobId);
      setSelectedJob(job);
    } catch {
      const found = jobs.find((j) => j.job_id === jobId) || null;
      setSelectedJob(found);
    }
  }

  function handleReferrerTypeChange(nextType: ReferrerType) {
    setReferrerType(nextType);
    setReferMyself(false);
    setReferrerEmpId("");
    setReferrerMobile("");
    setReferrerName("");
    setSocialPlatform("Instagram");
    setSocialOther("");
  }

  function handleMyselfToggle(checked: boolean) {
    setReferMyself(checked);
    setReferrerEmpId(checked ? profile.emp_id || "" : "");
  }

  const jobIsOpen = selectedJob?.status === "Open";
  const effectiveEmpId = referMyself ? profile.emp_id || "" : referrerEmpId;

  function buildPayload(): CandidateIntakeInput {
    const referred_by: CandidateIntakeInput["referred_by"] = { type: referrerType };
    if (referrerType === "Employee" || referrerType === "Counsellor") {
      referred_by.emp_id = effectiveEmpId.trim().toUpperCase();
    } else if (referrerType === "Candidate") {
      if (referrerName.trim()) referred_by.name = referrerName.trim();
      referred_by.mobile = referrerMobile.trim();
    } else if (referrerType === "External") {
      referred_by.name = referrerName.trim();
      referred_by.mobile = referrerMobile.trim();
    } else if (referrerType === "Social Media") {
      referred_by.name =
        socialPlatform === "Other" ? socialOther.trim() : socialPlatform;
    }
    return {
      ...values,
      father_name: values.father_name.trim() || undefined,
      notes: values.notes.trim() || undefined,
      referred_by,
    };
  }

  function goToReview(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!jobIsOpen) {
      setError("Selected opportunity is not Open.");
      return;
    }
    setError("");
    setReviewMode(true);
  }

  async function submitConfirmed() {
    if (!jobIsOpen) return;
    setSaving(true);
    setError("");
    try {
      const result = await candidateApi.createCandidate(buildPayload());
      onCreated(result.application_id);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create candidate");
      setReviewMode(false);
    } finally {
      setSaving(false);
    }
  }

  const reviewRows: Array<[string, string]> = [
    ["Opportunity", selectedJob ? `${selectedJob.job_id} · ${selectedJob.name} (${selectedJob.status})` : values.job_id],
    ["Candidate name", values.name],
    ["Father name", values.father_name || "—"],
    ["Mobile", values.mobile],
    ["Email", values.email],
    ["Date of birth", values.date_of_birth],
    ["Gender", values.gender],
    ["Experience", values.experience],
    ["Qualification", values.qualification],
    ["Referred by", referrerType],
    ...(referrerType === "Employee" || referrerType === "Counsellor"
      ? [["Referrer Emp ID", effectiveEmpId.toUpperCase() || "—"] as [string, string]]
      : []),
    ...(referrerType === "Candidate" || referrerType === "External"
      ? [
          ["Referrer name", referrerName || "—"] as [string, string],
          ["Referrer mobile", referrerMobile || "—"] as [string, string],
        ]
      : []),
    ...(referrerType === "Social Media"
      ? [["Social media page", socialPlatform === "Other" ? socialOther : socialPlatform] as [string, string]]
      : []),
    ["Intake notes", values.notes || "—"],
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <section
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-7"
        role="dialog"
        aria-modal="true"
        aria-labelledby="candidate-intake-title"
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="mb-1 text-[10px] font-bold tracking-[.18em] text-purple-700">
              CANDIDATE INTAKE · {reviewMode ? "STEP 2: REVIEW" : "STEP 1: DETAILS"}
            </p>
            <h2 id="candidate-intake-title" className="font-serif text-2xl text-slate-900">
              {reviewMode ? "Review before saving" : "Add a candidate"}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {reviewMode
                ? "Intake fields cannot be edited after creation. Verify every detail below."
                : "Enter the candidate’s details and referral source."}
            </p>
          </div>
          <button
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
            type="button"
            aria-label="Close"
            disabled={saving}
            onClick={onClose}
          >
            <X size={19} />
          </button>
        </div>

        {reviewMode ? (
          <div>
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
              {reviewRows.map(([label, val]) => (
                <div key={label} className="min-w-0">
                  <span className="block text-[10px] text-slate-500">{label}</span>
                  <strong className="mt-0.5 block break-words text-xs font-semibold text-slate-800">
                    {val}
                  </strong>
                </div>
              ))}
            </div>
            {error && (
              <p role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">
                {error}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                disabled={saving}
                onClick={() => setReviewMode(false)}
              >
                Back to edit
              </button>
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-lg bg-purple-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-purple-800 disabled:opacity-60"
                disabled={saving || !jobIsOpen}
                onClick={() => void submitConfirmed()}
              >
                {saving && <LoaderCircle className="animate-spin" size={15} />}
                {saving ? "Saving…" : "Confirm & Add candidate"}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={goToReview}>
            <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                {urlJobId ? (
                  <label className="block text-xs font-semibold text-slate-600">
                    Opportunity (from URL · read-only)
                    <input
                      className={`${inputClass} bg-slate-50 text-slate-600`}
                      readOnly
                      value={
                        selectedJob
                          ? `${selectedJob.job_id} · ${selectedJob.name} — ${selectedJob.country} (${selectedJob.status})`
                          : urlJobId
                      }
                    />
                  </label>
                ) : (
                  <>
                    <label className="block text-xs font-semibold text-slate-600">
                      Opportunity <span className="text-rose-600">*</span>
                      <select
                        className={inputClass}
                        required
                        disabled={loading || jobs.length === 0}
                        value={values.job_id}
                        onChange={(e) => void handleJobChange(e.target.value)}
                      >
                        <option value="">
                          {loading
                            ? "Loading open opportunities…"
                            : jobs.length
                              ? "Select an open opportunity"
                              : "No open opportunities available"}
                        </option>
                        {jobs.map((job) => (
                          <option key={job.job_id} value={job.job_id}>
                            {job.job_id} · {job.name} — {job.country}
                          </option>
                        ))}
                      </select>
                    </label>
                    {selectedJob && (
                      <p className="mt-1 text-[11px] text-slate-600">
                        Job name (read-only): <strong>{selectedJob.name}</strong> · Status:{" "}
                        <strong className={jobIsOpen ? "text-emerald-700" : "text-rose-700"}>
                          {selectedJob.status}
                        </strong>
                      </p>
                    )}
                  </>
                )}
                {jobsError && (
                  <p className="mt-1 text-[10px] text-rose-700">{jobsError}</p>
                )}
                {!loading && selectedJob && !jobIsOpen && (
                  <p className="mt-1 text-[11px] font-semibold text-rose-700">
                    This opportunity is {selectedJob.status}. Only Open jobs accept new candidates.
                  </p>
                )}
              </div>

              <label className="block text-xs font-semibold text-slate-600">
                Candidate name <span className="text-rose-600">*</span>
                <input
                  className={inputClass}
                  autoComplete="name"
                  maxLength={100}
                  required
                  value={values.name}
                  onChange={(e) => update("name", e.target.value)}
                />
              </label>

              <label className="block text-xs font-semibold text-slate-600">
                Father name
                <input
                  className={inputClass}
                  maxLength={100}
                  value={values.father_name}
                  onChange={(e) => update("father_name", e.target.value)}
                />
              </label>

              <label className="block text-xs font-semibold text-slate-600">
                Mobile number <span className="text-rose-600">*</span>
                <input
                  className={inputClass}
                  type="tel"
                  autoComplete="tel"
                  maxLength={20}
                  required
                  value={values.mobile}
                  onChange={(e) => update("mobile", e.target.value)}
                />
              </label>

              <label className="block text-xs font-semibold text-slate-600">
                Email <span className="text-rose-600">*</span>
                <input
                  className={inputClass}
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  required
                  value={values.email}
                  onChange={(e) => update("email", e.target.value)}
                />
              </label>

              <label className="block text-xs font-semibold text-slate-600">
                Date of birth <span className="text-rose-600">*</span>
                <input
                  className={inputClass}
                  type="date"
                  min={localDate(-70)}
                  max={localDate(-18)}
                  required
                  value={values.date_of_birth}
                  onChange={(e) => update("date_of_birth", e.target.value)}
                />
              </label>

              <label className="block text-xs font-semibold text-slate-600">
                Gender <span className="text-rose-600">*</span>
                <select
                  className={inputClass}
                  value={values.gender}
                  onChange={(e) => update("gender", e.target.value as IntakeFormValues["gender"])}
                >
                  <option>Male</option>
                  <option>Female</option>
                  <option>Other</option>
                </select>
              </label>

              <label className="block text-xs font-semibold text-slate-600">
                Experience <span className="text-rose-600">*</span>
                <input
                  className={inputClass}
                  maxLength={150}
                  required
                  value={values.experience}
                  onChange={(e) => update("experience", e.target.value)}
                />
              </label>

              <label className="block text-xs font-semibold text-slate-600">
                Qualification <span className="text-rose-600">*</span>
                <input
                  className={inputClass}
                  maxLength={150}
                  required
                  value={values.qualification}
                  onChange={(e) => update("qualification", e.target.value)}
                />
              </label>

              <label className="block text-xs font-semibold text-slate-600">
                Referred by <span className="text-rose-600">*</span>
                <select
                  className={inputClass}
                  value={referrerType}
                  onChange={(e) => handleReferrerTypeChange(e.target.value as ReferrerType)}
                >
                  <option>Direct</option>
                  <option>Employee</option>
                  <option>Counsellor</option>
                  <option>Candidate</option>
                  <option>External</option>
                  <option>Social Media</option>
                </select>
              </label>

              {(referrerType === "Employee" || referrerType === "Counsellor") && (
                <div className="space-y-2">
                  {profile.emp_id && (
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={referMyself}
                        onChange={(e) => handleMyselfToggle(e.target.checked)}
                      />
                      Myself ({profile.emp_id})
                    </label>
                  )}
                  {referMyself ? (
                    <label className="block text-xs font-semibold text-slate-600">
                      Your Employee ID
                      <input
                        className={`${inputClass} bg-slate-50 text-slate-600`}
                        readOnly
                        required
                        value={effectiveEmpId}
                      />
                    </label>
                  ) : profile.role === "admin" ? (
                    <label className="block text-xs font-semibold text-slate-600">
                      Team member <span className="text-rose-600">*</span>
                      <select
                        className={inputClass}
                        required
                        value={referrerEmpId}
                        onChange={(e) => setReferrerEmpId(e.target.value)}
                      >
                        <option value="">
                          Select an active {referrerType.toLowerCase()}
                        </option>
                        {staff.map((m) => (
                          <option key={m.id} value={m.emp_id}>
                            {m.name} · {m.emp_id}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <label className="block text-xs font-semibold text-slate-600">
                      Referrer employee ID <span className="text-rose-600">*</span>
                      <input
                        className={inputClass}
                        maxLength={12}
                        placeholder="e.g. YG26001"
                        required
                        value={referrerEmpId}
                        onChange={(e) => setReferrerEmpId(e.target.value.toUpperCase())}
                      />
                    </label>
                  )}
                </div>
              )}

              {referrerType === "Candidate" && (
                <>
                  <label className="block text-xs font-semibold text-slate-600">
                    Referring candidate name
                    <input
                      className={inputClass}
                      maxLength={100}
                      value={referrerName}
                      onChange={(e) => setReferrerName(e.target.value)}
                    />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600">
                    Referring candidate mobile <span className="text-rose-600">*</span>
                    <input
                      className={inputClass}
                      type="tel"
                      maxLength={20}
                      required
                      value={referrerMobile}
                      onChange={(e) => setReferrerMobile(e.target.value)}
                    />
                  </label>
                </>
              )}

              {referrerType === "External" && (
                <>
                  <label className="block text-xs font-semibold text-slate-600">
                    Referrer name <span className="text-rose-600">*</span>
                    <input
                      className={inputClass}
                      maxLength={100}
                      required
                      value={referrerName}
                      onChange={(e) => setReferrerName(e.target.value)}
                    />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600">
                    Referrer mobile <span className="text-rose-600">*</span>
                    <input
                      className={inputClass}
                      type="tel"
                      maxLength={20}
                      required
                      value={referrerMobile}
                      onChange={(e) => setReferrerMobile(e.target.value)}
                    />
                  </label>
                </>
              )}

              {referrerType === "Social Media" && (
                <>
                  <label className="block text-xs font-semibold text-slate-600">
                    Social media page <span className="text-rose-600">*</span>
                    <select
                      className={inputClass}
                      value={socialPlatform}
                      onChange={(e) => setSocialPlatform(e.target.value)}
                    >
                      {SOCIAL_MEDIA_OPTIONS.map((item) => (
                        <option key={item}>{item}</option>
                      ))}
                    </select>
                  </label>
                  {socialPlatform === "Other" && (
                    <label className="block text-xs font-semibold text-slate-600">
                      Platform / page name <span className="text-rose-600">*</span>
                      <input
                        className={inputClass}
                        maxLength={100}
                        required
                        value={socialOther}
                        onChange={(e) => setSocialOther(e.target.value)}
                      />
                    </label>
                  )}
                </>
              )}

              <label className="block text-xs font-semibold text-slate-600 sm:col-span-2">
                Intake notes
                <textarea
                  className={`${inputClass} min-h-20 resize-y`}
                  maxLength={500}
                  value={values.notes}
                  onChange={(e) => update("notes", e.target.value)}
                />
              </label>
            </div>

            {error && (
              <p role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">
                {error}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-purple-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-purple-800 disabled:opacity-60"
                disabled={loading || !jobIsOpen}
              >
                Review details
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

