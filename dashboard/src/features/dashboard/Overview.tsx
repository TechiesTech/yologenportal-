import { useEffect, useState } from "react";
import { ArrowRight, BriefcaseBusiness, Check, CircleHelp, FileText, LoaderCircle, UserRound } from "lucide-react";
import { api } from "../../shared/api/client";
import type { CandidateOverview, Job, JobOverview, PortalPage, Profile } from "../../shared/types";

interface Props {
  profile: Profile;
  goTo: (page: PortalPage) => void;
}

export default function Overview({ profile, goTo }: Props) {
  const [counts, setCounts] = useState({ open: 0, hold: 0, closed: 0 });
  const [jobs, setJobs] = useState<Job[]>([]);
  const [candidateMetrics, setCandidateMetrics] = useState<CandidateOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      api.jobs({ limit: 5 }),
      api.jobOverview(),
      api.candidateOverview(),
    ]).then(([recent, jobOverview, candidateOverview]) => {
      if (!active) return;
      setJobs(recent.items);
      setCounts({
        open: countJobs(jobOverview, "Open"),
        hold: countJobs(jobOverview, "On Hold"),
        closed: countJobs(jobOverview, "Closed"),
      });
      setCandidateMetrics(candidateOverview);
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Could not load dashboard data");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const total = counts.open + counts.hold + counts.closed;
  const max = Math.max(counts.open, counts.hold, counts.closed, 1);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const cardClass = "rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5";

  return (
    <div>
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div><p className="mb-1 text-[10px] font-bold tracking-[.18em] text-purple-700">YOUR RECRUITMENT DESK</p><h1 className="font-serif text-3xl text-slate-900 sm:text-4xl">{greeting}, {profile.name.split(" ")[0]}<span className="text-purple-700">.</span></h1><p className="mt-2 text-sm text-slate-500">Here’s what’s happening across your hiring workspace.</p></div>
        <span className="inline-flex items-center gap-2 rounded-lg border border-blue-100 bg-white px-3 py-2 text-xs text-slate-600"><span className="h-2 w-2 rounded-full bg-emerald-500" />{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</span>
      </div>
      {error && <div className="mb-4 flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">{error}<button className="font-semibold underline" onClick={() => window.location.reload()}>Refresh</button></div>}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="grid gap-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <article className={`${cardClass} bg-gradient-to-br from-purple-50 to-white`}><div className="flex items-center justify-between text-xs text-slate-600"><span>Open positions</span><span className="grid h-8 w-8 place-items-center rounded-lg bg-purple-100 text-purple-700"><BriefcaseBusiness size={16} /></span></div><strong className="mt-3 block font-serif text-3xl text-slate-900">{loading ? "—" : counts.open.toLocaleString()}</strong><span className="mt-1 block text-[10px] text-emerald-700">● Actively hiring</span></article>
            <article className={cardClass}><div className="flex items-center justify-between text-xs text-slate-600"><span>On hold</span><span className="grid h-8 w-8 place-items-center rounded-lg bg-amber-50 text-amber-700"><FileText size={16} /></span></div><strong className="mt-3 block font-serif text-3xl text-slate-900">{loading ? "—" : counts.hold.toLocaleString()}</strong><span className="mt-1 block text-[10px] text-slate-500">Paused opportunities</span></article>
            <article className={cardClass}><div className="flex items-center justify-between text-xs text-slate-600"><span>Closed roles</span><span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-100 text-slate-600"><Check size={16} /></span></div><strong className="mt-3 block font-serif text-3xl text-slate-900">{loading ? "—" : counts.closed.toLocaleString()}</strong><span className="mt-1 block text-[10px] text-slate-500">No longer accepting</span></article>
            <button className={`${cardClass} text-left transition hover:border-purple-200 hover:shadow-md`} onClick={() => goTo("candidates")}><div className="flex items-center justify-between text-xs text-slate-600"><span>Candidates</span><span className="grid h-8 w-8 place-items-center rounded-lg bg-purple-100 text-purple-700"><UserRound size={16} /></span></div><strong className="mt-3 block font-serif text-3xl text-slate-900">{loading ? "—" : (candidateMetrics?.total ?? 0).toLocaleString()}</strong><span className="mt-1 block text-[10px] text-slate-500">{candidateMetrics?.added_today ?? 0} added today · view pipeline →</span></button>
          </div>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between px-5 py-4 sm:px-6"><div><p className="mb-1 text-[9px] font-bold tracking-[.18em] text-purple-700">LATEST OPPORTUNITIES</p><h2 className="font-serif text-xl text-slate-900">Recently updated</h2></div><button className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-700 hover:text-purple-900" onClick={() => goTo("jobs")}>All listings <ArrowRight size={14} /></button></div>
            {loading ? <div className="flex min-h-44 items-center justify-center gap-2 text-xs text-slate-500"><LoaderCircle className="animate-spin" size={17} />Loading your latest listings…</div> :
              jobs.length === 0 ? <div className="flex min-h-52 flex-col items-center justify-center px-5 text-center"><span className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-purple-50 text-purple-700"><BriefcaseBusiness size={20} /></span><strong className="text-sm text-slate-800">No opportunities yet</strong><p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">New job listings will appear here once your workspace is set up.</p>{profile.role === "admin" && <button className="mt-3 text-xs font-semibold text-purple-700 hover:underline" onClick={() => goTo("jobs")}>Create your first job →</button>}</div> :
                <div className="border-t border-slate-100">{jobs.map((job) => <button key={job.job_id} className="flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3.5 text-left last:border-0 hover:bg-slate-50 sm:px-6" onClick={() => goTo("jobs")}><span className="h-8 w-1 shrink-0 rounded-full bg-purple-300" /><span className="min-w-0 flex-1"><strong className="block truncate text-xs font-semibold text-slate-800">{job.name}</strong><small className="mt-1 block truncate text-[10px] text-slate-500">{job.category} · {job.location}, {job.country}</small></span><span className="hidden text-right text-xs font-semibold text-slate-700 sm:block">{job.remaining ?? job.vacancy}<small className="mt-1 block text-[9px] font-normal text-slate-500">openings</small></span><span className={`rounded-md px-2 py-1 text-[9px] font-semibold ${job.status === "Open" ? "bg-emerald-50 text-emerald-700" : job.status === "On Hold" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"}`}>{job.status}</span><ArrowRight className="text-slate-400" size={14} /></button>)}</div>}
          </section>
        </div>

        <aside className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><p className="mb-1 text-[9px] font-bold tracking-[.18em] text-purple-700">AT A GLANCE</p><h2 className="font-serif text-xl text-slate-900">Role status</h2><div className="mt-4 flex items-baseline gap-2 border-b border-slate-100 pb-4"><strong className="font-serif text-3xl text-slate-900">{loading ? "—" : total.toLocaleString()}</strong><span className="text-xs text-slate-500">total listings</span></div><div className="grid gap-4 py-4">{[{ label: "Open", count: counts.open, color: "bg-emerald-600" }, { label: "On hold", count: counts.hold, color: "bg-amber-500" }, { label: "Closed", count: counts.closed, color: "bg-slate-400" }].map((item) => <div key={item.label}><div className="mb-1.5 flex justify-between text-[10px] text-slate-600"><span className="flex items-center gap-2"><i className={`h-2 w-2 rounded-sm ${item.color}`} />{item.label}</span><strong className="text-slate-800">{loading ? "—" : item.count}</strong></div><div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><span className={`block h-full rounded-full transition-all ${item.color}`} style={{ width: `${loading ? 0 : (item.count / max) * 100}%` }} /></div></div>)}</div><button className="flex w-full items-center justify-between border-t border-slate-100 pt-3 text-left text-xs font-semibold text-purple-700 hover:text-purple-900" onClick={() => goTo("jobs")}>Manage opportunities <ArrowRight size={14} /></button></section>
          <section className="relative overflow-hidden rounded-xl border border-purple-100 bg-gradient-to-br from-purple-50 to-blue-50 p-5"><span className="mb-3 grid h-9 w-9 place-items-center rounded-lg border border-purple-100 bg-white text-purple-700"><CircleHelp size={18} /></span><p className="mb-1 text-[9px] font-bold tracking-[.16em] text-purple-700">HERE TO HELP</p><h3 className="font-serif text-lg text-slate-900">A question about the portal?</h3><p className="mt-2 max-w-xs text-xs leading-5 text-slate-600">Reach out to your workspace administrator for access or listing support.</p><span className="pointer-events-none absolute -bottom-8 -right-1 font-sans text-8xl font-black text-purple-700/5">Y.</span></section>
        </aside>
      </div>
    </div>
  );
}

function countJobs(overview: JobOverview, status: "Open" | "On Hold" | "Closed"): number {
  return overview.by_status.find((item) => item._id === status)?.count ?? 0;
}
