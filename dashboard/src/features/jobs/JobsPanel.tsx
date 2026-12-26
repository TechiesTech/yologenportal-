import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine, ArrowUpFromLine, ChevronLeft, ChevronRight,
  CirclePlus, FileSpreadsheet, LoaderCircle, Search, SlidersHorizontal, X,
} from "lucide-react";
import { api } from "../../shared/api/client";
import JobEditor from "./JobEditor";
import type { ImportReport, Job, JobFilterOptions, JobInput, JobOverview, JobStatus } from "../../shared/types";

const statuses: JobStatus[] = ["Open", "On Hold", "Closed"];
const badgeStyle: Record<JobStatus, string> = {
  Open: "bg-emerald-50 text-emerald-700",
  "On Hold": "bg-amber-50 text-amber-700",
  Closed: "bg-slate-100 text-slate-600",
};

interface Props {
  isAdmin: boolean;
  notify: (message: string, kind?: "success" | "error") => void;
}

export default function JobsPanel({ isAdmin, notify }: Props) {
  const [items, setItems] = useState<Job[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [source, setSource] = useState("");
  const [country, setCountry] = useState("");
  const [category, setCategory] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState<Job | "new" | null>(null);
  const [detail, setDetail] = useState<Job | null>(null);
  const [detailLoading, setDetailLoading] = useState("");
  const [partners, setPartners] = useState<string[]>([]);
  const [partnerError, setPartnerError] = useState("");
  const [filterOptions, setFilterOptions] = useState<JobFilterOptions>({ countries: [], categories: [] });
  const [filterError, setFilterError] = useState("");
  const [overview, setOverview] = useState<JobOverview | null>(null);
  const [overviewError, setOverviewError] = useState("");
  const [importing, setImporting] = useState(false);
  const [report, setReport] = useState<ImportReport | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pageSize = 20;

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.jobs({
        page,
        limit: pageSize,
        status: status || undefined,
        source: isAdmin ? source || undefined : undefined,
        country: country.trim() || undefined,
        category: category.trim() || undefined,
        search: search || undefined,
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
      });
      setItems(response.items);
      setTotal(response.total);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load job listings");
    } finally {
      setLoading(false);
    }
  }, [category, country, fromDate, isAdmin, page, search, source, status, toDate]);

  useEffect(() => { void load(); }, [load]);

  const loadOverview = useCallback(async () => {
    setOverviewError("");
    try {
      setOverview(await api.jobOverview());
    } catch (cause) {
      setOverviewError(cause instanceof Error ? cause.message : "Could not load job summary");
    }
  }, []);

  useEffect(() => {
    void loadOverview();
    api.jobFilterOptions().then(setFilterOptions).catch((cause: unknown) => {
      setFilterError(cause instanceof Error ? cause.message : "Could not load job filters");
    });
  }, [loadOverview]);

  useEffect(() => {
    if (!isAdmin) return;
    api.sourcingPartners().then((result) => setPartners(result.map((partner) => partner.name))).catch((cause: unknown) => {
      setPartnerError(cause instanceof Error ? cause.message : "Could not load sourcing partners");
    });
  }, [isAdmin]);

  async function saveJob(data: JobInput) {
    const result = await api.saveJob(data, editor && editor !== "new" ? editor.job_id : undefined);
    notify(`Job ${result.job_id} ${result.action === "added" ? "created" : "updated"}`);
    await load();
    await loadOverview();
  }

  async function updateStatus(job: Job, next: JobStatus) {
    if (job.status === next) return;
    try {
      await api.changeJobStatus(job.job_id, next);
      notify(`${job.job_id} moved to ${next.toLowerCase()}`);
      await load();
      await loadOverview();
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : "Could not update job status", "error");
    }
  }

  async function openDetail(jobId: string) {
    setDetailLoading(jobId);
    try {
      setDetail(await api.job(jobId));
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : "Could not load job details", "error");
    } finally {
      setDetailLoading("");
    }
  }

  async function uploadFile(file?: File) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      notify("Choose an .xlsx workbook to import.", "error");
      return;
    }
    setImporting(true);
    setReport(null);
    try {
      const result = await api.uploadJobs(file);
      setReport(result);
      notify(`Import complete: ${result.added} added, ${result.updated} updated${result.errors.length ? `, ${result.errors.length} need attention` : ""}`, result.errors.length ? "error" : "success");
      await load();
      await loadOverview();
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : "Import failed", "error");
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function download(action: () => Promise<void>, label: string) {
    try {
      await action();
      notify(`${label} downloaded`);
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : `Could not download ${label.toLowerCase()}`, "error");
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const filtersActive = !!(status || source || country || category || search || fromDate || toDate);
  const countFor = (jobStatus: JobStatus) =>
    overview?.by_status.find((item) => item._id === jobStatus)?.count ?? 0;

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-end sm:p-6">
        <div><p className="mb-1 text-[10px] font-bold tracking-[.18em] text-purple-700">OPPORTUNITIES</p><h2 className="font-serif text-2xl text-slate-900">Job listings</h2><p className="mt-1 text-xs text-slate-500">{total.toLocaleString()} listings in your recruitment workspace</p></div>
        {isAdmin && <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" onChange={(event) => void uploadFile(event.target.files?.[0])} />
          <button className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60" disabled={importing} onClick={() => fileRef.current?.click()}>{importing ? <LoaderCircle className="animate-spin" size={15} /> : <ArrowUpFromLine size={15} />}{importing ? "Importing…" : "Import sheet"}</button>
          <button className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50" onClick={() => void download(api.downloadTemplate, "Template")}><FileSpreadsheet size={15} /> Template</button>
          <button className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50" onClick={() => void download(api.downloadJobs, "Job export")}><ArrowDownToLine size={15} /> Export</button>
          <button className="inline-flex items-center gap-2 rounded-lg bg-purple-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-purple-800" onClick={() => setEditor("new")}><CirclePlus size={16} /> Add a job</button>
        </div>}
      </div>

      {overviewError && <p className="border-t border-amber-100 bg-amber-50 px-5 py-2.5 text-xs text-amber-800">Job summary is unavailable: {overviewError}</p>}
      {filterError && <p className="border-t border-amber-100 bg-amber-50 px-5 py-2.5 text-xs text-amber-800">Filter suggestions are unavailable: {filterError}</p>}
      <div className="grid grid-cols-2 gap-3 border-t border-slate-100 p-4 sm:grid-cols-4 sm:px-6">
        <article className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-3"><span className="text-[10px] font-medium text-slate-500">Open listings</span><strong className="mt-1 block text-xl font-semibold text-emerald-700">{overview ? countFor("Open") : "—"}</strong></article>
        <article className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-3"><span className="text-[10px] font-medium text-slate-500">On hold</span><strong className="mt-1 block text-xl font-semibold text-amber-700">{overview ? countFor("On Hold") : "—"}</strong></article>
        <article className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-3"><span className="text-[10px] font-medium text-slate-500">Closing this week</span><strong className="mt-1 block text-xl font-semibold text-purple-700">{overview?.closing_in_7_days[0]?.count ?? (overview ? 0 : "—")}</strong></article>
        <article className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-3"><span className="text-[10px] font-medium text-slate-500">Open vacancies</span><strong className="mt-1 block text-xl font-semibold text-slate-900">{overview?.vacancies[0]?.remaining ?? (overview ? 0 : "—")}</strong></article>
      </div>

      {partnerError && isAdmin && <p className="border-t border-amber-100 bg-amber-50 px-5 py-2.5 text-xs text-amber-800">Sourcing partner suggestions are unavailable: {partnerError}</p>}
      {report && <div className={`flex items-start justify-between gap-4 border-t px-5 py-3 ${report.errors.length ? "border-amber-100 bg-amber-50" : "border-emerald-100 bg-emerald-50"}`}>
        <div><strong className="text-xs text-slate-800">Spreadsheet import</strong><p className="mt-1 text-xs text-slate-600">{report.added} added · {report.updated} updated · {report.errors.length} errors</p>{report.errors.length > 0 && <ul className="mt-2 list-inside list-disc text-xs leading-5 text-rose-800">{report.errors.slice(0, 8).map((item) => <li key={`${item.row}-${item.error}`}>Row {item.row}: {item.error}</li>)}</ul>}</div>
        <button className="rounded p-1 text-slate-500 hover:bg-white" aria-label="Dismiss import report" onClick={() => setReport(null)}><X size={16} /></button>
      </div>}

      <div className="flex flex-wrap items-center gap-2 border-y border-slate-100 bg-slate-50/70 px-4 py-3 sm:px-5">
        <label className="flex h-9 min-w-[180px] flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-slate-400 focus-within:border-purple-400">
          <Search size={16} /><input aria-label="Search job titles" className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400" placeholder="Search job titles…" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} />
        </label>
        <label className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-slate-500"><SlidersHorizontal size={14} /><select aria-label="Filter by status" className="max-w-28 bg-transparent text-xs outline-none" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">All statuses</option>{statuses.map((item) => <option key={item}>{item}</option>)}</select></label>
        {isAdmin && <select className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-600 outline-none" aria-label="Filter by source" value={source} onChange={(event) => { setSource(event.target.value); setPage(1); }}><option value="">All sources</option><option value="manual">Manual entry</option><option value="sheet">Spreadsheet</option></select>}
        <select className="h-9 max-w-40 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-600 outline-none focus:border-purple-400" aria-label="Filter by country" value={country} onChange={(event) => { setCountry(event.target.value); setPage(1); }}><option value="">All countries</option>{filterOptions.countries.map((item) => <option key={item}>{item}</option>)}</select>
        <select className="h-9 max-w-40 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-600 outline-none focus:border-purple-400" aria-label="Filter by category" value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }}><option value="">All categories</option>{filterOptions.categories.map((item) => <option key={item}>{item}</option>)}</select>
        <label className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[10px] text-slate-500">Added from<input aria-label="Filter jobs added from" type="date" className="w-28 bg-transparent text-xs text-slate-700 outline-none" max={toDate || undefined} value={fromDate} onChange={(event) => { setFromDate(event.target.value); setPage(1); }} /></label>
        <label className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[10px] text-slate-500">to<input aria-label="Filter jobs added to" type="date" className="w-28 bg-transparent text-xs text-slate-700 outline-none" min={fromDate || undefined} value={toDate} onChange={(event) => { setToDate(event.target.value); setPage(1); }} /></label>
        {filtersActive && <button className="px-1.5 text-xs font-semibold text-purple-700 hover:text-purple-900" onClick={() => { setStatus(""); setSource(""); setCountry(""); setCategory(""); setFromDate(""); setToDate(""); setSearchInput(""); setSearch(""); setPage(1); }}>Clear</button>}
      </div>

      {error && <div className="m-4 flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">{error}<button className="font-semibold underline" onClick={() => void load()}>Try again</button></div>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <thead className="bg-slate-50"><tr>{["ROLE", "LOCATION", "COMPENSATION", "VACANCIES", "STATUS", ...(isAdmin ? ["SOURCE"] : [])].map((heading) => <th key={heading} className={`border-b border-slate-100 px-4 py-3 text-[9px] font-bold tracking-wider text-slate-400 first:pl-5 ${heading === "SOURCE" ? "text-right" : ""}`}>{heading}</th>)}</tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={isAdmin ? 6 : 5} className="h-36 text-center text-xs text-slate-500"><LoaderCircle className="mr-2 inline animate-spin" size={17} />Loading opportunities…</td></tr> :
              items.length === 0 ? <tr><td colSpan={isAdmin ? 6 : 5} className="h-36 text-center text-xs text-slate-500">{filtersActive ? "No listings match these filters." : "No job listings yet."}{isAdmin && !filtersActive && <button className="ml-2 font-semibold text-purple-700 hover:underline" onClick={() => setEditor("new")}>Create your first listing</button>}</td></tr> :
                items.map((job) => (
                  <tr className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70" key={job.job_id}>
                    <td className="px-4 py-3.5 first:pl-5"><button className="flex max-w-64 flex-col gap-1 text-left" disabled={detailLoading === job.job_id} onClick={() => void openDetail(job.job_id)}><strong className="truncate text-xs font-semibold text-slate-800 hover:text-purple-700">{job.name}</strong><span className="text-[10px] text-slate-500">{job.category} · {job.job_id}</span></button></td>
                    <td className="px-4 py-3.5"><strong className="block max-w-36 truncate text-xs font-medium text-slate-700">{job.location}</strong><span className="mt-1 block text-[10px] text-slate-500">{job.country}</span></td>
                    <td className="px-4 py-3.5"><strong className="block text-xs font-medium text-slate-700">{job.currency} {job.salary}</strong><span className="mt-1 block text-[10px] text-slate-500">{job.experience} experience</span></td>
                    <td className="px-4 py-3.5"><strong className="block text-xs font-medium text-slate-700">{job.remaining ?? job.vacancy}<span className="font-normal text-slate-400"> / {job.vacancy}</span></strong><span className="mt-1 block text-[10px] text-slate-500">remaining</span></td>
                    <td className="px-4 py-3.5">{isAdmin ? <select className={`rounded-md border-0 px-2 py-1.5 text-[10px] font-semibold outline-none ${badgeStyle[job.status]}`} aria-label={`Status for ${job.name}`} value={job.status} onChange={(event) => void updateStatus(job, event.target.value as JobStatus)}>{statuses.map((item) => <option key={item}>{item}</option>)}</select> : <span className={`rounded-md px-2 py-1.5 text-[10px] font-semibold ${badgeStyle[job.status]}`}>{job.status}</span>}</td>
                    {isAdmin && <td className="px-5 py-3.5 text-right"><span className={`rounded-md px-2 py-1.5 text-[9px] font-semibold ${job.source === "sheet" ? "bg-amber-50 text-amber-800" : "bg-purple-50 text-purple-700"}`}>{job.source === "sheet" ? "Spreadsheet" : "Manual"}</span><button className="mt-1 block ml-auto text-[10px] font-semibold text-purple-700 hover:underline" onClick={() => setEditor(job)}>Edit</button></td>}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      <div className="flex min-h-14 items-center justify-between border-t border-slate-100 px-4 text-[10px] text-slate-500 sm:px-5"><span>{total === 0 ? "No results" : `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total} listings`}</span><div className="flex items-center gap-2"><button className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40" aria-label="Previous page" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}><ChevronLeft size={15} /></button><span>{page} / {totalPages}</span><button className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40" aria-label="Next page" disabled={page >= totalPages || loading} onClick={() => setPage(page + 1)}><ChevronRight size={15} /></button></div></div>

      {editor && isAdmin && <JobEditor job={editor === "new" ? undefined : editor} partners={partners} onClose={() => setEditor(null)} onSave={saveJob} />}
      {detail && <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetail(null); }}>
        <section className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="detail-title">
          <div className="mb-5 flex items-start justify-between gap-4"><div><p className="mb-1 text-[10px] font-bold tracking-widest text-purple-700">{detail.job_id} · {detail.category}</p><h2 id="detail-title" className="font-serif text-2xl text-slate-900">{detail.name}</h2></div><button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Close" onClick={() => setDetail(null)}><X size={19} /></button></div>
          <div className="mb-5 flex items-center gap-3 text-xs text-slate-600"><span className={`rounded-md px-2 py-1 font-semibold ${badgeStyle[detail.status]}`}>{detail.status}</span><span>{detail.location}, {detail.country}</span></div>
          <div className="grid grid-cols-2 gap-x-5 border-t border-slate-100">{[
            ["Compensation", `${detail.currency} ${detail.salary}`],
            ["Vacancies", `${detail.remaining ?? detail.vacancy} remaining of ${detail.vacancy}`],
            ["Experience", detail.experience],
            ["Qualification", detail.qualification],
            ["Client", detail.client || "Not specified"],
            ["Sourcing partner", detail.sourcing_partner || "Not specified"],
            ["Deadline", detail.deadline ? new Date(detail.deadline).toLocaleDateString() : "Not specified"],
            ["Gender", detail.gender || "Not specified"],
            ["Food & accommodation", detail.food_accommodation || "Not specified"],
            ["Visa / travel support", detail.visa_support || "Not specified"],
            ["Benefits", detail.benefits || "Not specified"],
            ["Preference", detail.preference || "Not specified"],
          ].map(([label, value]) => <div className="flex min-h-14 flex-col justify-center gap-1.5 border-b border-slate-100" key={label}><span className="text-[10px] text-slate-500">{label}</span><strong className="text-xs font-medium text-slate-800">{value}</strong></div>)}</div>
          {isAdmin && <div className="mt-5 flex justify-end gap-2"><button className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50" onClick={() => { setEditor(detail); setDetail(null); }}>Edit listing</button><button className="rounded-lg bg-purple-700 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-800" onClick={() => setDetail(null)}>Done</button></div>}
        </section>
      </div>}
    </section>
  );
}
