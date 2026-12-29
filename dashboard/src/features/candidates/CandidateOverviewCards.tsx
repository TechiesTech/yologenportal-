import type { CandidateFilters, CandidateOverview, UserRole } from "../../shared/types";
import { STAGE_COLORS } from "./candidateConstants";

interface Props {
  overview: CandidateOverview | null;
  role: UserRole;
  filters: CandidateFilters;
  onQuickFilter: <K extends keyof CandidateFilters>(key: K, value: CandidateFilters[K]) => void;
}

export default function CandidateOverviewCards({
  overview,
  role,
  filters,
  onQuickFilter,
}: Props) {
  const isAdmin = role === "admin";
  const isCounsellor = role === "counsellor";
  const isEmployee = role === "employee";

  const cards = [
    { label: "Candidates", value: overview?.total },
    { label: "Added today", value: overview?.added_today },
    { label: "Joined this month", value: overview?.joined_this_month },
    isEmployee
      ? { label: "My referrals", value: overview?.my_referrals }
      : isCounsellor
        ? { label: "Newly assigned", value: overview?.newly_assigned }
        : { label: "Follow-ups due", value: overview?.follow_up_due },
  ];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 border-t border-slate-100 p-4 sm:grid-cols-4 sm:px-6">
        {cards.map((item) => (
          <article
            key={item.label}
            className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-3"
          >
            <span className="text-[10px] font-medium text-slate-500">
              {item.label}
            </span>
            <strong className="mt-1 block text-xl font-semibold text-slate-900">
              {item.value === undefined ? "—" : item.value.toLocaleString()}
            </strong>
          </article>
        ))}
      </div>

      {overview && (
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-4 py-3 sm:px-6">
          {overview.by_stage?.map((item) => (
            <button
              key={item._id}
              type="button"
              onClick={() =>
                onQuickFilter("stage", filters.stage === item._id ? "" : item._id)
              }
              className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                filters.stage === item._id ? "ring-2 ring-purple-400" : ""
              } ${STAGE_COLORS[item._id] ?? "bg-slate-100 text-slate-600"}`}
            >
              {item._id}: {item.n}
            </button>
          ))}

          {isAdmin && overview.unassigned !== undefined && (
            <button
              type="button"
              onClick={() => onQuickFilter("unassigned", !filters.unassigned)}
              className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                filters.unassigned
                  ? "bg-amber-600 text-white"
                  : "bg-amber-50 text-amber-800 hover:bg-amber-100"
              }`}
            >
              Unassigned queue: {overview.unassigned}
            </button>
          )}

          {isCounsellor && overview.newly_assigned !== undefined && (
            <button
              type="button"
              onClick={() =>
                onQuickFilter("stage", filters.stage === "Assigned" ? "" : "Assigned")
              }
              className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                filters.stage === "Assigned"
                  ? "bg-purple-700 text-white"
                  : "bg-purple-50 text-purple-800 hover:bg-purple-100"
              }`}
            >
              Newly assigned: {overview.newly_assigned}
            </button>
          )}
        </div>
      )}
    </>
  );
}

