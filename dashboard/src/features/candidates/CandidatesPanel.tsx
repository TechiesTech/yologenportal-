import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownToLine, ChevronLeft, ChevronRight, CirclePlus, LoaderCircle,
  Search, SlidersHorizontal,
} from "lucide-react";
import { api } from "../../shared/api/client";
import type {
  Candidate,
  CandidateFilters,
  CandidateFilterOptions,
  CandidateOverview,
  CandidateSummary,
  CandidateSummaryGroup,
  Employee,
  Profile,
} from "../../shared/types";
import CandidateDetailsDialog from "./CandidateDetailsDialog";
import CandidateIntakeDialog from "./CandidateIntakeDialog";

interface Props {
  profile: Profile;
  notify: (message: string, kind?: "success" | "error") => void;
}

const stageOptions = [
  "New", "Assigned", "Profile Confirmed", "Documents Pending",
  "Documents Verified", "Interview", "Selected", "Visa Processing",
  "Joined", "Rejected", "Withdrawn",
];
const stageColor: Record<string, string> = {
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
const emptyFilters: CandidateFilters = {
  stage: "",
  job_id: "",
  country: "",
  counsellor: "",
  employee: "",
  referrer: "",
  search: "",
  from_date: "",
  to_date: "",
  interview_date: "",
  follow_up_due: false,
  passport_expiring: false,
  unassigned: false,
  needs_reassign: false,
};
const pageSize = 20;

function formatDate(value?: string): string {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.valueOf()) ? value : date.toLocaleDateString();
}

function formatDocuments(documents?: Candidate["documents"]): string {
  const entries = Object.entries(documents ?? {});
  if (entries.length === 0) return "—";
  const verified = entries.filter(([, doc]) => doc?.status === "Verified").length;
  return `${verified}/${entries.length} verified`;
}

function formatHistory(history?: Candidate["history"]): string {
  if (!history?.length) return "—";
  const latest = history[history.length - 1];
  return `${latest.action} (${history.length})`;
}

export default function CandidatesPanel({ profile, notify }: Props) {
  const isAdmin = profile.role === "admin";
  const canViewSensitiveFilters = profile.role !== "employee";
  const [filters, setFilters] = useState<CandidateFilters>({ ...emptyFilters, page: 1, limit: pageSize });
  const [searchInput, setSearchInput] = useState("");
  const [items, setItems] = useState<Candidate[]>([]);
  const [total, setTotal] = useState(0);
  const [overview, setOverview] = useState<CandidateOverview | null>(null);
  const [summary, setSummary] = useState<CandidateSummary | null>(null);
  const [options, setOptions] = useState<CandidateFilterOptions>({ jobs: [], countries: [] });
  const [staff, setStaff] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [summaryError, setSummaryError] = useState("");
  const [optionsError, setOptionsError] = useState("");
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [intakeOpen, setIntakeOpen] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const search = searchInput.trim();
      setFilters((current) => current.search === search ? current : { ...current, search });
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await api.candidates({ ...filters, page, limit: pageSize });
      setItems(result.items);
      setTotal(result.total);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load candidates");
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  const loadOverview = useCallback(async () => {
    try {
      setOverview(await api.candidateOverview());
    } catch (cause) {
      setSummaryError(cause instanceof Error ? cause.message : "Could not load candidate summary");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    let active = true;
    api.candidateFilterOptions().then((result) => {
      if (active) setOptions(result);
    }).catch((cause: unknown) => {
      if (active) setOptionsError(cause instanceof Error ? cause.message : "Could not load candidate filter options");
    });
    void loadOverview();
    if (isAdmin) {
      api.candidateSummary().then((result) => {
        if (active) setSummary(result);
      }).catch((cause: unknown) => {
        if (active) setSummaryError(cause instanceof Error ? cause.message : "Could not load candidate allocation summary");
      });
      api.employees({ status: "active", page: 1, limit: 100 }).then((result) => {
        if (active) setStaff(result.items);
      }).catch((cause: unknown) => {
        if (active) setOptionsError(cause instanceof Error ? cause.message : "Could not load active team members");
      });
    }
    return () => { active = false; };
  }, [isAdmin, loadOverview]);

  function updateFilter<K extends keyof CandidateFilters>(key: K, value: CandidateFilters[K]) {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  }

  function clearFilters() {
    setSearchInput("");
    setFilters({ ...emptyFilters, page: 1, limit: pageSize });
    setPage(1);
  }

  async function exportCandidates() {
    try {
      await api.exportCandidates(filters);
      notify("Candidate export downloaded");
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : "Could not export candidates", "error");
    }
  }

  function candidateCreated(applicationId: string) {
    notify(`Candidate ${applicationId} added`);
    void load();
    void loadOverview();
    if (isAdmin) {
      api.candidateSummary().then(setSummary).catch((cause: unknown) => {
        setSummaryError(cause instanceof Error ? cause.message : "Could not refresh candidate allocation summary");
      });
    }
    setSelectedId(applicationId);
  }

  function candidateChanged() {
    void load();
    void loadOverview();
    if (isAdmin) {
      api.candidateSummary().then(setSummary).catch((cause: unknown) => {
        setSummaryError(cause instanceof Error ? cause.message : "Could not refresh candidate allocation summary");
      });
    }
  }

  const currentPage = Math.min(page, Math.max(1, Math.ceil(total / pageSize)));
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const summarySections: Array<{ title: string; rows: CandidateSummaryGroup[]; emptyName: string }> = [
    { title: "By counsellor", rows: summary?.by_counsellor ?? [], emptyName: "Unassigned" },
    { title: "Added by", rows: summary?.by_added_by ?? [], emptyName: "Unknown" },
  ];
  const quickFilters: Array<{
    key: "follow_up_due" | "passport_expiring" | "unassigned" | "needs_reassign";
    label: string;
  }> = [
      { key: "follow_up_due", label: "Follow-up due" },
      { key: "passport_expiring", label: "Passport expiring" },
      ...(isAdmin ? [
        { key: "unassigned" as const, label: "Unassigned" },
        { key: "needs_reassign" as const, label: "Needs reassignment" },
      ] : []),
    ];
  const filtersActive = Object.entries(filters).some(([key, value]) =>
    !["page", "limit"].includes(key) && value !== "" && value !== false && value !== undefined);
  const advancedFilterCount = [
    filters.from_date,
    filters.to_date,
    filters.counsellor,
    filters.employee,
    filters.referrer,
    filters.interview_date,
    filters.follow_up_due,
    filters.passport_expiring,
    filters.unassigned,
    filters.needs_reassign,
  ].filter((value) => value !== "" && value !== undefined && value !== false).length;

  const tableHeadings = canViewSensitiveFilters ? [
    "S.NO", "APPLICATION ID", "CANDIDATE NAME", "FATHER NAME",
    "MOBILE", "EMAIL", "DATE OF BIRTH", "GENDER", "JOB ID", "JOB TITLE", "STAGE",
    "COUNSELLOR", "COUNSELLOR ID", "INTERVIEW DATE", "FOLLOW-UP DATE",
    "EXPERIENCE", "QUALIFICATION", "PASSPORT NUMBER", "PASSPORT EXPIRY", "PAN NUMBER", "AADHAAR NUMBER",
    "CURRENT LOCATION", "ADDRESS", "MARITAL STATUS", "OVERSEAS EXPERIENCE",
    "LANGUAGES", "EXPECTED SALARY", "AVAILABLE FROM", "EMERGENCY CONTACT",
    "EMERGENCY MOBILE", "REFERRAL TYPE", "REFERRED BY", "REFERRER ID",
    "REFERRED AT", "ADDED BY", "ADDED BY ID", "ADDED ON", "CONSENT AT",
    "DOCUMENTS", "HISTORY", "INTAKE NOTES", "ACTIONS",
  ] : [
    "S.NO", "APPLICATION ID", "CANDIDATE NAME",
    "MOBILE", "JOB ID", "JOB TITLE", "STAGE", "COUNSELLOR", "ACTIONS",
  ];

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-end sm:p-6">
        <div><p className="mb-1 text-[10px] font-bold tracking-[.18em] text-purple-700">CANDIDATE PIPELINE</p><h2 className="font-serif text-2xl text-slate-900">Candidates</h2><p className="mt-1 text-xs text-slate-500">Track candidate applications, recruitment stages and follow-ups.</p></div>
        <div className="flex flex-wrap gap-2">
          {isAdmin && <button className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50" onClick={() => void exportCandidates()}><ArrowDownToLine size={15} />Export filtered list</button>}
          <button className="inline-flex items-center gap-2 rounded-lg bg-purple-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-purple-800" onClick={() => setIntakeOpen(true)}><CirclePlus size={16} />Add a candidate</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 border-t border-slate-100 p-4 sm:grid-cols-4 sm:px-6">
        {[
          { label: "Candidates", value: overview?.total },
          { label: "Added today", value: overview?.added_today },
          { label: "Joined this month", value: overview?.joined_this_month },
          profile.role === "employee"
            ? { label: "My referrals", value: overview?.my_referrals }
            : { label: "Follow-ups due", value: overview?.follow_up_due },
        ].map((item) => <article key={item.label} className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-3"><span className="text-[10px] font-medium text-slate-500">{item.label}</span><strong className="mt-1 block text-xl font-semibold text-slate-900">{item.value === undefined ? "—" : item.value.toLocaleString()}</strong></article>)}
      </div>
      {overview && <div className="flex flex-wrap gap-2 border-t border-slate-100 px-4 py-3 sm:px-6">
        {overview.by_stage.map((item) => <span key={item._id} className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${stageColor[item._id] ?? "bg-slate-100 text-slate-600"}`}>{item._id}: {item.n}</span>)}
        {isAdmin && overview.unassigned !== undefined && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-800">Unassigned: {overview.unassigned}</span>}
      </div>}
      {summaryError && <p className="border-t border-amber-100 bg-amber-50 px-5 py-2.5 text-xs text-amber-800">Candidate metrics may be incomplete: {summaryError}</p>}
      {optionsError && <p className="border-t border-amber-100 bg-amber-50 px-5 py-2.5 text-xs text-amber-800">Some filter suggestions are unavailable: {optionsError}</p>}

      <div className="border-y border-slate-100 bg-slate-50/70 p-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex h-9 w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-slate-400 sm:w-[250px] lg:w-[280px]"><Search size={15} /><input aria-label="Search candidates" className="w-full min-w-0 bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400" placeholder="Name, mobile or application ID…" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} /></label>
          <label className="flex h-9 w-full items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-slate-500 sm:w-[155px]"><SlidersHorizontal size={14} /><select aria-label="Filter candidates by stage" className="w-full min-w-0 bg-transparent text-xs outline-none" value={filters.stage ?? ""} onChange={(event) => updateFilter("stage", event.target.value)}><option value="">All stages</option>{stageOptions.map((stage) => <option key={stage}>{stage}</option>)}</select></label>
          <select className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-600 outline-none focus:border-purple-400 sm:w-[230px]" aria-label="Filter candidates by opportunity" value={filters.job_id ?? ""} onChange={(event) => updateFilter("job_id", event.target.value)}><option value="">All opportunities</option>{options.jobs.map((job) => <option key={job.job_id} value={job.job_id}>{job.job_id} · {job.name}</option>)}</select>
          {canViewSensitiveFilters && <select className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-600 outline-none focus:border-purple-400 sm:w-[160px]" aria-label="Filter candidates by country" value={filters.country ?? ""} onChange={(event) => updateFilter("country", event.target.value)}><option value="">All countries</option>{options.countries.map((country) => <option key={country}>{country}</option>)}</select>}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button type="button" className={`relative grid h-9 w-9 shrink-0 place-items-center rounded-lg border shadow-sm transition ${showAdvancedFilters || advancedFilterCount > 0 ? "border-purple-200 bg-purple-50 text-purple-800 hover:bg-purple-100" : "border-slate-200 bg-white text-slate-600 hover:border-purple-200 hover:text-purple-700"}`} aria-label={showAdvancedFilters ? "Hide additional filters" : "Show additional filters"} title={showAdvancedFilters ? "Hide additional filters" : "Show additional filters"} aria-expanded={showAdvancedFilters} aria-controls="candidate-advanced-filters" onClick={() => setShowAdvancedFilters((visible) => !visible)}>
              <SlidersHorizontal size={16} />{advancedFilterCount > 0 && <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-purple-700 px-1 text-[8px] font-bold text-white">{advancedFilterCount}</span>}
            </button>
            {filtersActive && <button type="button" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50" onClick={clearFilters}>Clear</button>}
          </div>
        </div>
        {showAdvancedFilters && <section id="candidate-advanced-filters" className="mt-3 rounded-xl border border-purple-100 bg-white p-3 sm:p-4" aria-label="Advanced candidate filters">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div><h3 className="text-xs font-semibold text-slate-800">Advanced filters</h3><p className="mt-1 text-[10px] text-slate-500">Narrow the list by dates, ownership or follow-up status.</p></div>
            {advancedFilterCount > 0 && <span className="shrink-0 rounded-full bg-purple-50 px-2 py-1 text-[9px] font-semibold text-purple-800">{advancedFilterCount} active</span>}
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-3">
              <h4 className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">Dates</h4>
              <div className="flex flex-wrap gap-2">
                <label className="flex h-9 w-full items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[10px] text-slate-500 sm:w-[180px]">Added from<input aria-label="Candidates added from" className="w-full min-w-0 bg-transparent text-xs text-slate-700 outline-none" type="date" max={filters.to_date || undefined} value={filters.from_date ?? ""} onChange={(event) => updateFilter("from_date", event.target.value)} /></label>
                <label className="flex h-9 w-full items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[10px] text-slate-500 sm:w-[145px]">to<input aria-label="Candidates added to" className="w-full min-w-0 bg-transparent text-xs text-slate-700 outline-none" type="date" min={filters.from_date || undefined} value={filters.to_date ?? ""} onChange={(event) => updateFilter("to_date", event.target.value)} /></label>
                {canViewSensitiveFilters && <label className="flex h-9 w-full items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[10px] text-slate-500 sm:w-[180px]">Interview<input aria-label="Filter by interview date" className="w-full min-w-0 bg-transparent text-xs text-slate-700 outline-none" type="date" value={filters.interview_date ?? ""} onChange={(event) => updateFilter("interview_date", event.target.value)} /></label>}
              </div>
            </div>
            {isAdmin && <div className="rounded-lg bg-slate-50 p-3">
              <h4 className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">Team & referral</h4>
              <div className="flex flex-wrap gap-2">
                <select className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-600 outline-none focus:border-purple-400 sm:w-[190px]" aria-label="Filter by counsellor" value={filters.counsellor ?? ""} onChange={(event) => updateFilter("counsellor", event.target.value)}><option value="">All counsellors</option>{staff.filter((member) => member.role === "counsellor").map((member) => <option key={member.id} value={member.emp_id}>{member.name} · {member.emp_id}</option>)}</select>
                <select className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-600 outline-none focus:border-purple-400 sm:w-[190px]" aria-label="Filter by employee" value={filters.employee ?? ""} onChange={(event) => updateFilter("employee", event.target.value)}><option value="">All employees</option>{staff.filter((member) => member.role === "employee").map((member) => <option key={member.id} value={member.emp_id}>{member.name} · {member.emp_id}</option>)}</select>
                <input className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-600 outline-none placeholder:text-slate-400 focus:border-purple-400 sm:w-[160px]" aria-label="Filter by referrer ID" placeholder="Referrer ID" maxLength={12} value={filters.referrer ?? ""} onChange={(event) => updateFilter("referrer", event.target.value)} />
              </div>
            </div>}
            {canViewSensitiveFilters && <div className="rounded-lg bg-slate-50 p-3">
              <h4 className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">Follow-up & status</h4>
              <div className="flex flex-wrap gap-2">
                {quickFilters.map(({ key, label }) => <label key={key} className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-600"><input type="checkbox" checked={!!filters[key]} onChange={(event) => updateFilter(key, event.target.checked)} />{label}</label>)}
              </div>
            </div>}
          </div>
        </section>}
      </div>

      {error && <div role="alert" className="m-4 flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">{error}<button className="font-semibold underline" onClick={() => void load()}>Try again</button></div>}
      <div className="overflow-x-auto">
        <table className={`w-full border-collapse text-left ${canViewSensitiveFilters ? "min-w-[3800px]" : "min-w-[980px]"}`}>
          <thead className="bg-slate-50">
            <tr>
              {tableHeadings.map((heading) => (
                <th
                  key={heading}
                  className={`whitespace-nowrap border-b border-slate-100 px-3 py-3 text-[10px] font-extrabold tracking-wider text-slate-600 first:pl-5 ${heading === "ACTIONS" ? "text-right pr-5" : ""}`}
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={tableHeadings.length} className="h-36 text-center text-xs text-slate-500"><LoaderCircle className="mr-2 inline animate-spin" size={17} />Loading candidates…</td></tr> :
              items.length === 0 ? <tr><td colSpan={tableHeadings.length} className="h-36 text-center text-xs text-slate-500">{filtersActive ? "No candidates match these filters." : "No candidates yet. Add a candidate to begin your pipeline."}</td></tr> :
                items.map((candidate, index) => (
                  <tr key={candidate.application_id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-3 py-3.5 pl-5 text-[10px] text-slate-500">{(page - 1) * pageSize + index + 1}</td>
                    <td className="whitespace-nowrap px-3 py-3.5"><button className="text-xs font-semibold text-purple-700 hover:underline" onClick={() => setSelectedId(candidate.application_id)}>{candidate.application_id}</button></td>
                    <td className="max-w-44 truncate px-3 py-3.5" title={candidate.name}><button className="text-left text-xs font-semibold text-slate-800 hover:text-purple-700" onClick={() => setSelectedId(candidate.application_id)}>{candidate.name}</button></td>
                    {canViewSensitiveFilters && <td className="max-w-40 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.father_name || ""}>{candidate.father_name || "—"}</td>}
                    <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{candidate.mobile || "—"}</td>
                    {canViewSensitiveFilters && <>
                      <td className="max-w-48 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.email || ""}>{candidate.email || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{formatDate(candidate.date_of_birth)}</td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{candidate.gender || "—"}</td>
                    </>}
                    <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{candidate.job_id}</td>
                    <td className="max-w-48 truncate px-3 py-3.5 text-xs font-medium text-slate-700" title={candidate.job_name}>{candidate.job_name}</td>
                    <td className="whitespace-nowrap px-3 py-3.5"><span className={`rounded-md px-2 py-1.5 text-[10px] font-semibold ${stageColor[candidate.stage] ?? "bg-slate-100 text-slate-600"}`}>{candidate.stage}</span></td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{candidate.assigned_to?.name ?? "Unassigned"}</td>
                    {canViewSensitiveFilters && <>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{candidate.assigned_to?.emp_id || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{formatDate(candidate.interview_date)}</td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{formatDate(candidate.follow_up_date)}</td>
                      <td className="max-w-36 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.experience || ""}>{candidate.experience || "—"}</td>
                      <td className="max-w-40 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.qualification || ""}>{candidate.qualification || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs uppercase text-slate-600">{candidate.passport_number?.toUpperCase() || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{formatDate(candidate.passport_expiry)}</td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs uppercase text-slate-600">{candidate.pan_number?.toUpperCase() || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{candidate.aadhar_number || "—"}</td>
                      <td className="max-w-36 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.current_location || ""}>{candidate.current_location || "—"}</td>
                      <td className="max-w-48 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.address || ""}>{candidate.address || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{candidate.marital_status || "—"}</td>
                      <td className="max-w-40 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.overseas_experience || ""}>{candidate.overseas_experience || "—"}</td>
                      <td className="max-w-36 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.languages || ""}>{candidate.languages || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{candidate.expected_salary || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{formatDate(candidate.available_from)}</td>
                      <td className="max-w-36 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.emergency_name || ""}>{candidate.emergency_name || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{candidate.emergency_mobile || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{candidate.referred_by?.type || "—"}</td>
                      <td className="max-w-36 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.referred_by?.name || ""}>{candidate.referred_by?.name || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{candidate.referred_by?.referrer_id || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{formatDate(candidate.referred_by?.referred_at)}</td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{candidate.created_by?.name || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{candidate.created_by?.emp_id || "—"}</td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{formatDate(candidate.created_at)}</td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{formatDate(candidate.consent_at)}</td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">{formatDocuments(candidate.documents)}</td>
                      <td className="max-w-44 truncate px-3 py-3.5 text-xs text-slate-600" title={formatHistory(candidate.history)}>{formatHistory(candidate.history)}</td>
                      <td className="max-w-48 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.notes || ""}>{candidate.notes || "—"}</td>
                    </>}
                    <td className="whitespace-nowrap px-3 py-3.5 pr-5 text-right">
                      <button className="rounded-md border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 hover:border-purple-200 hover:text-purple-700" onClick={() => setSelectedId(candidate.application_id)}>View</button>
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      <div className="flex min-h-14 items-center justify-between border-t border-slate-100 px-4 text-[10px] text-slate-500 sm:px-5"><span>{total === 0 ? "No results" : `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total} candidates`}</span><div className="flex items-center gap-2"><button className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40" aria-label="Previous page" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}><ChevronLeft size={15} /></button><span>{currentPage} / {totalPages}</span><button className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40" aria-label="Next page" disabled={page >= totalPages || loading} onClick={() => setPage((current) => current + 1)}><ChevronRight size={15} /></button></div></div>

      {isAdmin && <section className="border-t border-slate-100 p-5 sm:p-6">
        <div className="mb-4"><p className="mb-1 text-[9px] font-bold tracking-[.16em] text-purple-700">TEAM PIPELINE</p><h3 className="font-serif text-xl text-slate-900">Candidate allocation</h3><p className="mt-1 text-xs text-slate-500">Applications grouped by counsellor and creator.</p></div>
        {!summary ? <p className="text-xs text-slate-500">Allocation summary is not available.</p> : <div className="grid gap-4 lg:grid-cols-2">
          {summarySections.map(({ title, rows, emptyName }) => <div className="overflow-hidden rounded-lg border border-slate-100" key={title}>
            <h4 className="bg-slate-50 px-3 py-2.5 text-[10px] font-semibold text-slate-700">{title}</h4>
            {rows.length === 0 ? <p className="px-3 py-4 text-xs text-slate-500">No pipeline data.</p> : <div className="divide-y divide-slate-100">{rows.slice(0, 8).map((row, index) => <div key={`${row._id.name}-${row._id.stage}-${index}`} className="flex items-center justify-between gap-3 px-3 py-2"><span className="min-w-0 truncate text-[10px] text-slate-600">{row._id.name || emptyName} · {row._id.stage}</span><strong className="text-[10px] text-slate-800">{row.count}</strong></div>)}</div>}
          </div>)}
        </div>}
      </section>}

      {intakeOpen && <CandidateIntakeDialog profile={profile} onClose={() => setIntakeOpen(false)} onCreated={candidateCreated} />}
      {selectedId && <CandidateDetailsDialog key={selectedId} applicationId={selectedId} profile={profile} onClose={() => setSelectedId("")} onChanged={async () => candidateChanged()} notify={notify} />}
    </section>
  );
}
