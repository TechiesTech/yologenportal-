import { useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import type {
  CandidateFilterOptions,
  CandidateFilters,
  Employee,
  UserRole,
} from "../../shared/types";
import { STAGE_OPTIONS } from "./candidateConstants";

interface Props {
  role: UserRole;
  filters: CandidateFilters;
  searchInput: string;
  onSearchChange: (value: string) => void;
  onUpdateFilter: <K extends keyof CandidateFilters>(key: K, value: CandidateFilters[K]) => void;
  onClear: () => void;
  options: CandidateFilterOptions;
  staff: Employee[];
  filtersActive: boolean;
}

export default function CandidateFiltersBar({
  role,
  filters,
  searchInput,
  onSearchChange,
  onUpdateFilter,
  onClear,
  options,
  staff,
  filtersActive,
}: Props) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const isAdmin = role === "admin";
  const canViewSensitive = role !== "employee";

  const quickFilters: Array<{
    key: "follow_up_due" | "passport_expiring" | "unassigned" | "needs_reassign";
    label: string;
  }> = [
    { key: "follow_up_due", label: "Follow-up due" },
    { key: "passport_expiring", label: "Passport expiring" },
    ...(isAdmin
      ? [
          { key: "unassigned" as const, label: "Unassigned" },
          { key: "needs_reassign" as const, label: "Needs reassignment" },
        ]
      : []),
  ];

  const advancedCount = [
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
  ].filter((v) => v !== "" && v !== undefined && v !== false).length;

  return (
    <div className="border-y border-slate-100 bg-white px-2 py-2">
      <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto">
        <label className="flex h-8 w-[250px] shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-slate-400 lg:w-[280px]">
          <Search size={15} />
          <input
            aria-label="Search candidates"
            className="w-full min-w-0 bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400"
            placeholder="Name, mobile or application ID…"
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </label>

        <label className="flex h-8 w-[160px] shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-slate-500">
          <SlidersHorizontal size={14} />
          <select
            aria-label="Filter candidates by stage"
            className="w-full min-w-0 bg-transparent text-xs outline-none"
            value={filters.stage || ""}
            onChange={(e) => onUpdateFilter("stage", e.target.value)}
          >
            <option value="">All stages</option>
            {STAGE_OPTIONS.map((stage) => (
              <option key={stage}>{stage}</option>
            ))}
          </select>
        </label>

        <select
          className="h-8 w-[230px] shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-600 outline-none focus:border-purple-400"
          aria-label="Filter candidates by opportunity"
          value={filters.job_id || ""}
          onChange={(e) => onUpdateFilter("job_id", e.target.value)}
        >
          <option value="">All opportunities</option>
          {options.jobs.map((job) => (
            <option key={job.job_id} value={job.job_id}>
              {job.job_id} · {job.name}
            </option>
          ))}
        </select>

        {canViewSensitive && (
          <select
            className="h-8 w-[160px] shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-600 outline-none focus:border-purple-400"
            aria-label="Filter candidates by country"
            value={filters.country || ""}
            onChange={(e) => onUpdateFilter("country", e.target.value)}
          >
            <option value="">All countries</option>
            {options.countries.map((country) => (
              <option key={country}>{country}</option>
            ))}
          </select>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {canViewSensitive && (
            <button
              type="button"
              className={`relative grid h-8 w-8 shrink-0 place-items-center rounded-lg border shadow-sm transition ${
                showAdvanced || advancedCount > 0
                  ? "border-purple-200 bg-purple-50 text-purple-800 hover:bg-purple-100"
                  : "border-slate-200 bg-white text-slate-600 hover:border-purple-200 hover:text-purple-700"
              }`}
              aria-label={showAdvanced ? "Hide additional filters" : "Show additional filters"}
              title={showAdvanced ? "Hide additional filters" : "Show additional filters"}
              onClick={() => setShowAdvanced((v) => !v)}
            >
              <SlidersHorizontal size={16} />
              {advancedCount > 0 && (
                <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-purple-700 px-1 text-[8px] font-bold text-white">
                  {advancedCount}
                </span>
              )}
            </button>
          )}
          {filtersActive && (
            <button
              type="button"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              onClick={onClear}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {showAdvanced && canViewSensitive && (
        <section
          className="mt-3 rounded-xl border border-purple-100 bg-white p-3 sm:p-4"
          aria-label="Advanced candidate filters"
        >
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h3 className="text-xs font-semibold text-slate-800">Advanced filters</h3>
              <p className="mt-1 text-[10px] text-slate-500">
                Narrow the list by dates, ownership or follow-up status.
              </p>
            </div>
            {advancedCount > 0 && (
              <span className="shrink-0 rounded-full bg-purple-50 px-2 py-1 text-[9px] font-semibold text-purple-800">
                {advancedCount} active
              </span>
            )}
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-3">
              <h4 className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Dates
              </h4>
              <div className="flex flex-wrap gap-2">
                <label className="flex h-9 w-full items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[10px] text-slate-500 sm:w-[180px]">
                  Added from
                  <input
                    aria-label="Candidates added from"
                    className="w-full min-w-0 bg-transparent text-xs text-slate-700 outline-none"
                    type="date"
                    max={filters.to_date || undefined}
                    value={filters.from_date || ""}
                    onChange={(e) => onUpdateFilter("from_date", e.target.value)}
                  />
                </label>
                <label className="flex h-9 w-full items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[10px] text-slate-500 sm:w-[145px]">
                  to
                  <input
                    aria-label="Candidates added to"
                    className="w-full min-w-0 bg-transparent text-xs text-slate-700 outline-none"
                    type="date"
                    min={filters.from_date || undefined}
                    value={filters.to_date || ""}
                    onChange={(e) => onUpdateFilter("to_date", e.target.value)}
                  />
                </label>
                <label className="flex h-9 w-full items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[10px] text-slate-500 sm:w-[180px]">
                  Interview
                  <input
                    aria-label="Filter by interview date"
                    className="w-full min-w-0 bg-transparent text-xs text-slate-700 outline-none"
                    type="date"
                    value={filters.interview_date || ""}
                    onChange={(e) => onUpdateFilter("interview_date", e.target.value)}
                  />
                </label>
              </div>
            </div>

            {isAdmin && (
              <div className="rounded-lg bg-slate-50 p-3">
                <h4 className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Team & referral
                </h4>
                <div className="flex flex-wrap gap-2">
                  <select
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-600 outline-none focus:border-purple-400 sm:w-[190px]"
                    aria-label="Filter by counsellor"
                    value={filters.counsellor || ""}
                    onChange={(e) => onUpdateFilter("counsellor", e.target.value)}
                  >
                    <option value="">All counsellors</option>
                    {staff
                      .filter((m) => m.role === "counsellor")
                      .map((m) => (
                        <option key={m.id} value={m.emp_id}>
                          {m.name} · {m.emp_id}
                        </option>
                      ))}
                  </select>
                  <select
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-600 outline-none focus:border-purple-400 sm:w-[190px]"
                    aria-label="Filter by employee"
                    value={filters.employee || ""}
                    onChange={(e) => onUpdateFilter("employee", e.target.value)}
                  >
                    <option value="">All employees</option>
                    {staff
                      .filter((m) => m.role === "employee")
                      .map((m) => (
                        <option key={m.id} value={m.emp_id}>
                          {m.name} · {m.emp_id}
                        </option>
                      ))}
                  </select>
                  <input
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-600 outline-none placeholder:text-slate-400 focus:border-purple-400 sm:w-[160px]"
                    aria-label="Filter by referrer ID"
                    placeholder="Referrer ID"
                    maxLength={12}
                    value={filters.referrer || ""}
                    onChange={(e) => onUpdateFilter("referrer", e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="rounded-lg bg-slate-50 p-3">
              <h4 className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Follow-up & status
              </h4>
              <div className="flex flex-wrap gap-2">
                {quickFilters.map(({ key, label }) => (
                  <label
                    key={key}
                    className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-600"
                  >
                    <input
                      type="checkbox"
                      checked={!!filters[key]}
                      onChange={(e) => onUpdateFilter(key, e.target.checked)}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

