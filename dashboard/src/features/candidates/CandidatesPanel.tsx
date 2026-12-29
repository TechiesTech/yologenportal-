import { useCallback, useEffect, useState } from "react";
import { ArrowDownToLine, CirclePlus } from "lucide-react";
import type {
  Candidate,
  CandidateFilterOptions,
  CandidateFilters,
  CandidateOverview,
  CandidateSummary,
  Employee,
  Profile,
} from "../../shared/types";
import { candidateApi } from "./candidateApi";
import CandidateDetailsModal from "./CandidateDetailsModal";
import CandidateFiltersBar from "./CandidateFiltersBar";
import CandidateIntakeModal from "./CandidateIntakeModal";
import CandidateOverviewCards from "./CandidateOverviewCards";
import CandidateTable from "./CandidateTable";

interface Props {
  profile: Profile;
  notify: (message: string, kind?: "success" | "error") => void;
}

const EMPTY_FILTERS: CandidateFilters = {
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

const PAGE_SIZE = 20;

export default function CandidatesPanel({ profile, notify }: Props) {
  const isAdmin = profile.role === "admin";
  const [filters, setFilters] = useState<CandidateFilters>({ ...EMPTY_FILTERS });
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
  const [intakeOpen, setIntakeOpen] = useState(() => {
    return !!new URLSearchParams(window.location.search).get("job_id");
  });
  const [selectedId, setSelectedId] = useState("");

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const search = searchInput.trim();
      setFilters((cur) => (cur.search === search ? cur : { ...cur, search }));
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await candidateApi.listCandidates({
        ...filters,
        page,
        limit: PAGE_SIZE,
      });
      setItems(result.items || []);
      setTotal(result.total || 0);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load candidates");
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  const loadOverview = useCallback(async () => {
    try {
      setOverview(await candidateApi.getOverview());
    } catch (cause) {
      setSummaryError(
        cause instanceof Error ? cause.message : "Could not load candidate summary",
      );
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    let active = true;
    candidateApi
      .getFilterOptions()
      .then((result) => {
        if (active) setOptions(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setOptionsError(
            cause instanceof Error ? cause.message : "Could not load filter options",
          );
        }
      });

    void loadOverview();

    if (isAdmin) {
      candidateApi
        .getSummary()
        .then((result) => {
          if (active) setSummary(result);
        })
        .catch((cause: unknown) => {
          if (active) {
            setSummaryError(
              cause instanceof Error ? cause.message : "Could not load allocation summary",
            );
          }
        });

      Promise.all([
        candidateApi.listActiveEmployees("counsellor"),
        candidateApi.listActiveEmployees("employee"),
      ])
        .then(([counsellors, employees]) => {
          if (active) {
            setStaff([...(counsellors.items || []), ...(employees.items || [])]);
          }
        })
        .catch((cause: unknown) => {
          if (active) {
            setOptionsError(
              cause instanceof Error ? cause.message : "Could not load active team members",
            );
          }
        });
    }

    return () => {
      active = false;
    };
  }, [isAdmin, loadOverview]);

  function updateFilter<K extends keyof CandidateFilters>(key: K, value: CandidateFilters[K]) {
    setFilters((cur) => ({ ...cur, [key]: value }));
    setPage(1);
  }

  function clearFilters() {
    setSearchInput("");
    setFilters({ ...EMPTY_FILTERS });
    setPage(1);
  }

  async function exportCandidates() {
    try {
      await candidateApi.exportCandidates(filters);
      notify("Candidate export downloaded");
    } catch (cause) {
      notify(
        cause instanceof Error ? cause.message : "Could not export candidates",
        "error",
      );
    }
  }

  function refreshAll() {
    void load();
    void loadOverview();
    if (isAdmin) {
      candidateApi
        .getSummary()
        .then(setSummary)
        .catch((cause: unknown) => {
          setSummaryError(
            cause instanceof Error ? cause.message : "Could not refresh allocation summary",
          );
        });
    }
  }

  function candidateCreated(applicationId: string) {
    notify(`Candidate ${applicationId} added`);
    refreshAll();
    setSelectedId(applicationId);
  }

  const filtersActive = Object.values(filters).some(
    (v) => v !== "" && v !== false && v !== undefined,
  );

  const summarySections = [
    { title: "By counsellor", rows: summary?.by_counsellor ?? [], emptyName: "Unassigned" },
    { title: "Added by", rows: summary?.by_added_by ?? [], emptyName: "Unknown" },
  ];

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-end sm:p-6">
        <div>
          <p className="mb-1 text-[10px] font-bold tracking-[.18em] text-purple-700">
            CANDIDATE PIPELINE
          </p>
          <h2 className="font-serif text-2xl text-slate-900">Candidates</h2>
          <p className="mt-1 text-xs text-slate-500">
            Track candidate applications, recruitment stages and follow-ups.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isAdmin && (
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              onClick={() => void exportCandidates()}
            >
              <ArrowDownToLine size={15} />
              Export filtered list
            </button>
          )}
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-lg bg-purple-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-purple-800"
            onClick={() => setIntakeOpen(true)}
          >
            <CirclePlus size={16} />
            Add a candidate
          </button>
        </div>
      </div>

      <CandidateOverviewCards
        overview={overview}
        role={profile.role}
        filters={filters}
        onQuickFilter={updateFilter}
      />

      {summaryError && (
        <p className="border-t border-amber-100 bg-amber-50 px-5 py-2.5 text-xs text-amber-800">
          Candidate metrics may be incomplete: {summaryError}
        </p>
      )}
      {optionsError && (
        <p className="border-t border-amber-100 bg-amber-50 px-5 py-2.5 text-xs text-amber-800">
          Some filter suggestions are unavailable: {optionsError}
        </p>
      )}

      <CandidateFiltersBar
        role={profile.role}
        filters={filters}
        searchInput={searchInput}
        onSearchChange={setSearchInput}
        onUpdateFilter={updateFilter}
        onClear={clearFilters}
        options={options}
        staff={staff}
        filtersActive={filtersActive}
      />

      <CandidateTable
        role={profile.role}
        items={items}
        total={total}
        page={page}
        pageSize={PAGE_SIZE}
        loading={loading}
        error={error}
        filtersActive={filtersActive}
        onRetry={() => void load()}
        onPageChange={setPage}
        onSelect={setSelectedId}
      />

      {isAdmin && (
        <section className="border-t border-slate-100 p-5 sm:p-6">
          <div className="mb-4">
            <p className="mb-1 text-[9px] font-bold tracking-[.16em] text-purple-700">
              TEAM PIPELINE
            </p>
            <h3 className="font-serif text-xl text-slate-900">Candidate allocation</h3>
            <p className="mt-1 text-xs text-slate-500">
              Applications grouped by counsellor and creator.
            </p>
          </div>
          {!summary ? (
            <p className="text-xs text-slate-500">Allocation summary is not available.</p>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {summarySections.map(({ title, rows, emptyName }) => (
                <div className="overflow-hidden rounded-lg border border-slate-100" key={title}>
                  <h4 className="bg-slate-50 px-3 py-2.5 text-[10px] font-semibold text-slate-700">
                    {title}
                  </h4>
                  {rows.length === 0 ? (
                    <p className="px-3 py-4 text-xs text-slate-500">No pipeline data.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {rows.slice(0, 8).map((row, index) => (
                        <div
                          key={`${row._id.name}-${row._id.stage}-${index}`}
                          className="flex items-center justify-between gap-3 px-3 py-2"
                        >
                          <span className="min-w-0 truncate text-[10px] text-slate-600">
                            {row._id.name || emptyName} · {row._id.stage}
                          </span>
                          <strong className="text-[10px] text-slate-800">{row.count}</strong>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {intakeOpen && (
        <CandidateIntakeModal
          profile={profile}
          onClose={() => setIntakeOpen(false)}
          onCreated={candidateCreated}
        />
      )}

      {selectedId && (
        <CandidateDetailsModal
          key={selectedId}
          applicationId={selectedId}
          profile={profile}
          onClose={() => setSelectedId("")}
          onChanged={async () => refreshAll()}
          notify={notify}
        />
      )}
    </section>
  );
}

