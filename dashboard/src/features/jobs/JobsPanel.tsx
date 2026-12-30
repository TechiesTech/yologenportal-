import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine, ArrowUpFromLine, CheckCircle2, ChevronLeft, ChevronRight,
  CircleAlert, CirclePlus, FileSpreadsheet, LoaderCircle, Search,
  SlidersHorizontal, X,
} from "lucide-react";
import { api } from "../../shared/api/client";
import JobEditor from "./JobEditor";
import type { ImportPreview, ImportReport, Job, JobFilterOptions, JobInput, JobOverview, JobStatus } from "../../shared/types";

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
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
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

  async function previewFile(file?: File) {
    if (!file) return;
    setImportFile(file);
    setImportPreview(null);
    setImportError("");
    setReport(null);
    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      setImportError("Choose an .xlsx workbook to import.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setImportError("The workbook is larger than 5 MB.");
      return;
    }
    setPreviewing(true);
    try {
      setImportPreview(await api.previewJobUpload(file));
    } catch (cause) {
      setImportError(cause instanceof Error ? cause.message : "Could not preview this workbook");
    } finally {
      setPreviewing(false);
    }
  }

  async function uploadFile() {
    if (!importFile || !importPreview || importPreview.missing_columns.length) return;
    setImporting(true);
    setImportError("");
    try {
      const result = await api.uploadJobs(importFile);
      setReport(result);
      notify(`Import complete: ${result.added} added, ${result.updated} updated${result.errors.length ? `, ${result.errors.length} need attention` : ""}`, result.errors.length ? "error" : "success");
      await load();
      await loadOverview();
    } catch (cause) {
      setImportError(cause instanceof Error ? cause.message : "Import failed");
    } finally {
      setImporting(false);
    }
  }

  function closeImport() {
    if (previewing || importing) return;
    setImportOpen(false);
    setImportFile(null);
    setImportPreview(null);
    setImportError("");
    setReport(null);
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
    <section className="recruitment-panel w-full">
      <div className="flex flex-col justify-between gap-3 px-1 py-2 sm:flex-row sm:items-start sm:py-3">
        <div><p className="mb-1 text-[10px] font-bold tracking-[.18em] text-purple-700">OPPORTUNITIES</p><h2 className="font-serif text-2xl text-slate-900">Job listings</h2><p className="mt-1 text-xs text-slate-500">{total.toLocaleString()} listings in your recruitment workspace</p></div>
        {isAdmin && <div className="flex flex-wrap gap-1.5">
          <button className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50" onClick={() => { setImportOpen(true); setImportFile(null); setImportPreview(null); setImportError(""); setReport(null); }}><ArrowUpFromLine size={15} />Import sheet</button>
          <button className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50" onClick={() => void download(api.downloadTemplate, "Template")}><FileSpreadsheet size={15} /> Template</button>
          <button className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50" onClick={() => void download(api.downloadJobs, "Job export")}><ArrowDownToLine size={15} /> Export</button>
          <button className="inline-flex items-center gap-2 rounded-lg bg-purple-700 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-purple-800" onClick={() => setEditor("new")}><CirclePlus size={16} /> Add a job</button>
        </div>}
      </div>

      {overviewError && <p className="border-t border-amber-100 bg-amber-50 px-5 py-2.5 text-xs text-amber-800">Job summary is unavailable: {overviewError}</p>}
      {filterError && <p className="border-t border-amber-100 bg-amber-50 px-5 py-2.5 text-xs text-amber-800">Filter suggestions are unavailable: {filterError}</p>}
      <div className="grid grid-cols-2 gap-2 border-t border-slate-100 py-2 sm:grid-cols-4">
        <article className="rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-2"><span className="text-[10px] font-medium text-slate-500">Open listings</span><strong className="mt-0.5 block text-lg font-semibold text-emerald-700">{overview ? countFor("Open") : "—"}</strong></article>
        <article className="rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-2"><span className="text-[10px] font-medium text-slate-500">On hold</span><strong className="mt-0.5 block text-lg font-semibold text-amber-700">{overview ? countFor("On Hold") : "—"}</strong></article>
        <article className="rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-2"><span className="text-[10px] font-medium text-slate-500">Closing this week</span><strong className="mt-0.5 block text-lg font-semibold text-purple-700">{overview?.closing_in_7_days[0]?.count ?? (overview ? 0 : "—")}</strong></article>
        <article className="rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-2"><span className="text-[10px] font-medium text-slate-500">Open vacancies</span><strong className="mt-0.5 block text-lg font-semibold text-slate-900">{overview?.vacancies[0]?.remaining ?? (overview ? 0 : "—")}</strong></article>
      </div>

      {partnerError && isAdmin && <p className="border-t border-amber-100 bg-amber-50 px-5 py-2.5 text-xs text-amber-800">Sourcing partner suggestions are unavailable: {partnerError}</p>}
      <div className="flex w-full flex-nowrap items-center gap-1.5 overflow-x-auto border-y border-slate-100 bg-white px-2 py-2">
        <label className="flex h-8 min-w-[180px] flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-slate-400 focus-within:border-purple-400">
          <Search size={16} /><input aria-label="Search job titles" className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400" placeholder="Search job titles…" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} />
        </label>
        <label className="flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2 text-slate-500"><SlidersHorizontal size={14} /><select aria-label="Filter by status" className="max-w-28 bg-transparent text-xs outline-none" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">All statuses</option>{statuses.map((item) => <option key={item}>{item}</option>)}</select></label>
        {isAdmin && <select className="h-8 shrink-0 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-600 outline-none" aria-label="Filter by source" value={source} onChange={(event) => { setSource(event.target.value); setPage(1); }}><option value="">All sources</option><option value="manual">Manual entry</option><option value="sheet">Spreadsheet</option></select>}
        <select className="h-8 max-w-40 shrink-0 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-600 outline-none focus:border-purple-400" aria-label="Filter by country" value={country} onChange={(event) => { setCountry(event.target.value); setPage(1); }}><option value="">All countries</option>{filterOptions.countries.map((item) => <option key={item}>{item}</option>)}</select>
        <select className="h-8 max-w-40 shrink-0 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-600 outline-none focus:border-purple-400" aria-label="Filter by category" value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }}><option value="">All categories</option>{filterOptions.categories.map((item) => <option key={item}>{item}</option>)}</select>
        <label className="flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2 text-[10px] text-slate-500">from<input aria-label="Filter jobs from" type="date" className="w-28 bg-transparent text-xs text-slate-700 outline-none" max={toDate || undefined} value={fromDate} onChange={(event) => { setFromDate(event.target.value); setPage(1); }} /></label>
        <label className="flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2 text-[10px] text-slate-500">to<input aria-label="Filter jobs added to" type="date" className="w-28 bg-transparent text-xs text-slate-700 outline-none" min={fromDate || undefined} value={toDate} onChange={(event) => { setToDate(event.target.value); setPage(1); }} /></label>
        {filtersActive && <button className="shrink-0 px-1.5 text-xs font-semibold text-purple-700 hover:text-purple-900" onClick={() => { setStatus(""); setSource(""); setCountry(""); setCategory(""); setFromDate(""); setToDate(""); setSearchInput(""); setSearch(""); setPage(1); }}>Clear</button>}
      </div>

      {error && <div className="my-2 flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">{error}<button className="font-semibold underline" onClick={() => void load()}>Try again</button></div>}
      <div className="max-h-[calc(100vh-18rem)] overflow-auto rounded-md border border-slate-200/80 bg-white">
        <table className="w-full min-w-[1650px] border-collapse text-left">
          <thead className="bg-slate-50"><tr>{["S.NO", "JOB ID", "JOB TITLE", "CATEGORY", "COUNTRY", "LOCATION", "SALARY", "CURRENCY", "VACANCIES", "APPLIED", "FILLED", "LEFT", ...(isAdmin ? ["SOURCING PARTNER", "STATUS"] : ["STATUS"]), "EXPERIENCE", "QUALIFICATION", "ACTIONS"].map((heading) => <th key={heading} className={`sticky top-0 z-10 border-b border-slate-200 bg-slate-50 px-2.5 py-2 text-[10px] font-extrabold tracking-wider text-slate-600 first:pl-3 ${heading === "ACTIONS" ? "text-right" : ""}`}>{heading}</th>)}</tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={isAdmin ? 17 : 16} className="h-24 text-center text-xs text-slate-500"><LoaderCircle className="mr-2 inline animate-spin" size={17} />Loading opportunities…</td></tr> :
              items.length === 0 ? <tr><td colSpan={isAdmin ? 17 : 16} className="h-24 text-center text-xs text-slate-500">{filtersActive ? "No listings match these filters." : "No job listings yet."}{isAdmin && !filtersActive && <button className="ml-2 font-semibold text-purple-700 hover:underline" onClick={() => setEditor("new")}>Create your first listing</button>}</td></tr> :
                items.map((job, index) => (
                  <tr className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70" key={job.job_id}>
                    <td className="px-2.5 py-2.5 pl-3 text-[10px] text-slate-500">{(page - 1) * pageSize + index + 1}</td>
                    <td className="px-2.5 py-2.5 text-xs font-semibold text-purple-700">{job.job_id}</td>
                    <td className="max-w-48 truncate px-2.5 py-2.5 text-xs font-semibold text-slate-800">{job.name}</td>
                    <td className="px-2.5 py-2.5 text-xs text-slate-600">{job.category}</td>
                    <td className="px-2.5 py-2.5 text-xs text-slate-600">{job.country}</td>
                    <td className="max-w-36 truncate px-2.5 py-2.5 text-xs text-slate-600">{job.location}</td>
                    <td className="px-2.5 py-2.5 text-xs text-slate-600">{job.salary}</td>
                    <td className="px-2.5 py-2.5 text-xs text-slate-600">{job.currency}</td>
                    <td className="px-2.5 py-2.5 text-xs text-slate-600">{job.vacancy}</td>
                    <td className="px-2.5 py-2.5 text-xs text-slate-600">{job.applied ?? 0}</td>
                    <td className="px-2.5 py-2.5 text-xs text-slate-600">{job.filled ?? 0}</td>
                    <td className="px-2.5 py-2.5 text-xs">{job.left !== undefined && job.left <= 0 ? <span className="rounded-md bg-rose-50 px-2 py-1 text-[10px] font-semibold text-rose-700">Filled</span> : <span className="font-semibold text-emerald-700">{job.left ?? job.remaining ?? "—"}</span>}</td>
                    {isAdmin && <td className="max-w-40 truncate px-2.5 py-2.5 text-xs text-slate-600">{job.sourcing_partner}</td>}
                    <td className="px-2.5 py-2.5">{isAdmin ? <select className={`rounded-md border-0 px-2 py-1.5 text-[10px] font-semibold outline-none ${badgeStyle[job.status]}`} aria-label={`Status for ${job.name}`} value={job.status} onChange={(event) => void updateStatus(job, event.target.value as JobStatus)}>{statuses.map((item) => <option key={item}>{item}</option>)}</select> : <span className={`rounded-md px-2 py-1.5 text-[10px] font-semibold ${badgeStyle[job.status]}`}>{job.status}</span>}</td>
                    <td className="max-w-36 truncate px-2.5 py-2.5 text-xs text-slate-600">{job.experience}</td>
                    <td className="max-w-40 truncate px-2.5 py-2.5 text-xs text-slate-600">{job.qualification}</td>
                    <td className="px-3 py-2.5 text-right"><div className="flex justify-end gap-2"><button className="rounded-md border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 hover:border-purple-200 hover:text-purple-700 disabled:opacity-50" disabled={detailLoading === job.job_id} onClick={() => void openDetail(job.job_id)}>{detailLoading === job.job_id ? "Loading…" : "View"}</button>{isAdmin && <button className="rounded-md px-2.5 py-1.5 text-[10px] font-semibold text-purple-700 hover:bg-purple-50" onClick={() => setEditor(job)}>Edit</button>}</div></td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      <div className="flex min-h-11 items-center justify-between border-t border-slate-100 px-2 text-[10px] text-slate-500"><span>{total === 0 ? "No results" : `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total} listings`}</span><div className="flex items-center gap-2"><button className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40" aria-label="Previous page" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}><ChevronLeft size={15} /></button><span>{page} / {totalPages}</span><button className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40" aria-label="Next page" disabled={page >= totalPages || loading} onClick={() => setPage(page + 1)}><ChevronRight size={15} /></button></div></div>

      {importOpen && <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) closeImport(); }}>
        <section className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl" role="dialog" aria-modal="true" aria-labelledby="import-title">
          <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
            <div><p className="mb-1 text-[10px] font-bold tracking-widest text-purple-700">SPREADSHEET IMPORT</p><h2 id="import-title" className="font-serif text-xl text-slate-900">Preview before upload</h2><p className="mt-1 text-xs text-slate-500">Check the workbook and required fields before adding jobs.</p></div>
            <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-40" aria-label="Close import" disabled={previewing || importing} onClick={closeImport}><X size={18} /></button>
          </div>

          <input ref={fileRef} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void previewFile(file); }} />

          {importing ? <div className="px-6 py-12 text-center"><LoaderCircle className="mx-auto animate-spin text-purple-700" size={30} /><p className="mt-3 text-sm font-semibold text-slate-800">Uploading your jobs…</p><p className="mt-1 text-xs text-slate-500">Please keep this window open while the workbook is processed.</p><div className="mx-auto mt-5 h-1.5 max-w-xs overflow-hidden rounded-full bg-purple-100"><div className="h-full w-2/3 animate-pulse rounded-full bg-purple-700" /></div></div> :
            report ? <div className="space-y-4 px-5 py-5 sm:px-6">
              <div className={`flex items-start gap-3 rounded-xl border p-4 ${report.errors.length ? "border-amber-200 bg-amber-50" : "border-emerald-200 bg-emerald-50"}`}>
                {report.errors.length ? <CircleAlert className="mt-0.5 shrink-0 text-amber-700" size={19} /> : <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-700" size={19} />}
                <div><strong className="text-sm text-slate-900">Import {report.errors.length ? "completed with issues" : "complete"}</strong><p className="mt-1 text-xs text-slate-600">{report.added} added · {report.updated} updated · {report.errors.length} {report.errors.length === 1 ? "error" : "errors"}</p></div>
              </div>
              {report.errors.length > 0 && <div><h3 className="mb-2 text-xs font-bold text-slate-800">Rows that need attention</h3><ul className="max-h-56 space-y-1.5 overflow-y-auto rounded-lg border border-rose-100 bg-rose-50/60 p-3 text-xs leading-5 text-rose-800">{report.errors.map((item, index) => <li key={`${item.row}-${index}`}><strong>Row {item.row}:</strong> {item.error}</li>)}</ul></div>}
              <div className="flex justify-end"><button className="rounded-lg bg-purple-700 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-800" onClick={closeImport}>Done</button></div>
            </div> :
              <div className="space-y-4 px-5 py-5 sm:px-6">
                <div className="flex flex-col gap-3 rounded-xl border border-dashed border-purple-200 bg-purple-50/50 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3"><span className="rounded-lg bg-white p-2 text-purple-700 shadow-sm"><FileSpreadsheet size={19} /></span><div className="min-w-0"><p className="truncate text-xs font-semibold text-slate-800">{importFile?.name || "Choose an Excel workbook"}</p><p className="mt-1 text-[10px] text-slate-500">{importFile ? `${(importFile.size / 1024).toFixed(0)} KB · .xlsx` : "Excel workbook · up to 5 MB"}</p></div></div>
                  <button className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-purple-200 hover:text-purple-700 disabled:opacity-50" disabled={previewing} onClick={() => fileRef.current?.click()}>{importFile ? "Choose another" : "Browse files"}</button>
                </div>

                {previewing && <div className="flex items-center gap-2 rounded-lg border border-purple-100 bg-purple-50 px-3 py-3 text-xs text-purple-800"><LoaderCircle className="animate-spin" size={16} />Checking workbook and required fields…</div>}
                {importError && <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"><CircleAlert className="mt-0.5 shrink-0" size={15} />{importError}</div>}

                {importPreview && <>
                  {importPreview.missing_columns.length > 0 && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3"><p className="text-xs font-bold text-rose-800">Required columns are missing</p><p className="mt-1 text-xs leading-5 text-rose-700">{importPreview.missing_columns.join(", ")}</p><p className="mt-1 text-[10px] text-rose-700">Add these exact headers to the workbook. Upload is disabled until they are present.</p></div>}
                  <div className="flex items-center justify-between gap-3"><div><p className="text-xs font-semibold text-slate-800">Workbook preview</p><p className="mt-0.5 text-[10px] text-slate-500">{importPreview.total_rows} data {importPreview.total_rows === 1 ? "row" : "rows"} found · showing up to 5</p></div>{importPreview.error_count > 0 && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-semibold text-amber-800">{importPreview.error_count} field issues</span>}</div>
                  {importPreview.preview.length > 0 ? <div className="overflow-x-auto rounded-lg border border-slate-200"><table className="w-full min-w-[480px] text-left"><thead className="bg-slate-50"><tr>{["ROW", "JOB ID", "JOB TITLE", "COUNTRY", "STATUS"].map((heading) => <th key={heading} className="px-3 py-2 text-[9px] font-bold tracking-wide text-slate-500">{heading}</th>)}</tr></thead><tbody>{importPreview.preview.map((item) => <tr className="border-t border-slate-100" key={item.row}><td className="px-3 py-2 text-[10px] text-slate-500">{item.row}</td><td className="whitespace-nowrap px-3 py-2 text-[10px] text-slate-600">{item.job_id || <span className="italic text-purple-700">Assigned on upload</span>}</td><td className="max-w-40 truncate px-3 py-2 text-[10px] font-medium text-slate-800">{item.name || "—"}</td><td className="px-3 py-2 text-[10px] text-slate-600">{item.country || "—"}</td><td className="px-3 py-2 text-[10px] text-slate-600">{item.status || "—"}</td></tr>)}</tbody></table></div> : importPreview.total_rows === 0 && <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">No job rows were found in this workbook.</p>}
                  {importPreview.errors.length > 0 && <div><p className="mb-1.5 text-[10px] font-semibold text-amber-800">Check these rows before importing. Valid rows can still be uploaded.</p><ul className="max-h-28 space-y-1 overflow-y-auto rounded-lg border border-amber-100 bg-amber-50/60 p-2.5 text-[10px] leading-4 text-amber-900">{importPreview.errors.slice(0, 12).map((item, index) => <li key={`${item.row}-${index}`}>Row {item.row}: {item.error}</li>)}</ul>{importPreview.error_count > importPreview.errors.length && <p className="mt-1 text-[10px] text-amber-800">Showing the first {importPreview.errors.length} of {importPreview.error_count} field issues. All upload errors will be listed in the result.</p>}</div>}
                </>}

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50" disabled={previewing} onClick={closeImport}>Cancel</button><button className="inline-flex items-center gap-2 rounded-lg bg-purple-700 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-800 disabled:cursor-not-allowed disabled:opacity-50" disabled={!importPreview || !importFile || previewing || !!importPreview.missing_columns.length || importPreview.total_rows === 0} onClick={() => void uploadFile()}><ArrowUpFromLine size={14} />Upload {importPreview ? `${importPreview.total_rows} ${importPreview.total_rows === 1 ? "job" : "jobs"}` : "jobs"}</button></div>
              </div>}
        </section>
      </div>}

      {editor && isAdmin && <JobEditor job={editor === "new" ? undefined : editor} partners={partners} onClose={() => setEditor(null)} onSave={saveJob} />}
      {detail && <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetail(null); }}>
        <section className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="detail-title">
          <div className="mb-5 flex items-start justify-between gap-4"><div><p className="mb-1 text-[10px] font-bold tracking-widest text-purple-700">{detail.job_id} · {detail.category}</p><h2 id="detail-title" className="font-serif text-2xl text-slate-900">{detail.name}</h2></div><button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Close" onClick={() => setDetail(null)}><X size={19} /></button></div>
          <div className="mb-5 flex items-center gap-3 text-xs text-slate-600"><span className={`rounded-md px-2 py-1 font-semibold ${badgeStyle[detail.status]}`}>{detail.status}</span><span>{detail.location}, {detail.country}</span></div>
          <div className="grid grid-cols-1 gap-x-5 border-t border-slate-100 sm:grid-cols-2">{[
            { label: "Job ID", value: detail.job_id, requirement: "System" },
            { label: "Date added", value: detail.date_added ? new Date(detail.date_added).toLocaleDateString() : "Not available", requirement: "System" },
            { label: "Job title", value: detail.name, requirement: "Required" },
            { label: "Category", value: detail.category, requirement: "Required" },
            { label: "Status", value: detail.status, requirement: "Required" },
            { label: "Country", value: detail.country, requirement: "Required" },
            { label: "Location", value: detail.location, requirement: "Required" },
            { label: "Salary", value: detail.salary, requirement: "Required" },
            { label: "Currency", value: detail.currency, requirement: "Required" },
            { label: "Vacancies", value: String(detail.vacancy), requirement: "Required" },
            { label: "Remaining vacancies", value: detail.remaining === undefined ? "Not provided" : String(detail.remaining), requirement: "Optional" },
            { label: "Applied candidates", value: String(detail.applied ?? 0), requirement: "System" },
            { label: "Seats filled", value: String(detail.filled ?? 0), requirement: "System" },
            { label: "Seats left", value: detail.left !== undefined && detail.left <= 0 ? "Filled" : String(detail.left ?? detail.remaining ?? "—"), requirement: "System" },
            { label: "Sourcing partner", value: detail.sourcing_partner || "Not provided", requirement: "Required" },
            { label: "Experience", value: detail.experience, requirement: "Required" },
            { label: "Qualification", value: detail.qualification, requirement: "Required" },
            { label: "Application deadline", value: detail.deadline ? new Date(detail.deadline).toLocaleDateString() : "Not provided", requirement: "Optional" },
            { label: "Food & accommodation", value: detail.food_accommodation || "Not provided", requirement: "Optional" },
            { label: "Visa / travel support", value: detail.visa_support || "Not provided", requirement: "Optional" },
            { label: "Arranged by", value: detail.arranged_by || "Not provided", requirement: "Optional" },
            { label: "Benefits", value: detail.benefits || "Not provided", requirement: "Optional" },
            { label: "Preference", value: detail.preference || "Not provided", requirement: "Optional" },
            { label: "Age limit", value: detail.age_limit || "Not provided", requirement: "Optional" },
            { label: "Gender requirement", value: detail.gender || "Not provided", requirement: "Optional" },
            ...(isAdmin ? [{ label: "Source", value: detail.source === "sheet" ? "Spreadsheet" : "Manual", requirement: "System" }] : []),
          ].map(({ label, value, requirement }) => <div className="flex min-h-14 items-center justify-between gap-3 border-b border-slate-100 py-2.5" key={label}><span className="text-[10px] text-slate-500">{label}</span><div className="flex items-center gap-2 text-right"><strong className="text-xs font-medium text-slate-800">{value}</strong><span className={`shrink-0 rounded px-1.5 py-0.5 text-[8px] font-semibold ${requirement === "Required" ? "bg-purple-50 text-purple-700" : requirement === "Optional" ? "bg-slate-100 text-slate-500" : "bg-blue-50 text-blue-700"}`}>{requirement}</span></div></div>)}</div>
          {isAdmin && <div className="mt-5 flex justify-end gap-2"><button className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50" onClick={() => { setEditor(detail); setDetail(null); }}>Edit listing</button><button className="rounded-lg bg-purple-700 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-800" onClick={() => setDetail(null)}>Done</button></div>}
        </section>
      </div>}
    </section>
  );
}
