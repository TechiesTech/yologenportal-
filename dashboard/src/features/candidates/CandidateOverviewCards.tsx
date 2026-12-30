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
  if (isAdmin && overview?.unassigned !== undefined) {
    cards.push({ label: "Unassigned queue", value: overview.unassigned });
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-2 border-t border-slate-100 py-2 sm:grid-cols-4 lg:grid-cols-5">
        {cards.map((item) => (
          <article
            key={item.label}
            className="rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-2"
          >
            <span className="text-[10px] font-medium text-slate-500">
              {item.label}
            </span>
            <strong className="mt-0.5 block text-lg font-semibold text-slate-900">
              {item.value === undefined ? "—" : item.value.toLocaleString()}
            </strong>
          </article>
        ))}

      </div>

      {overview && (
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-4 py-3 sm:px-6">
          {overview.by_stage?.filter((item) => item._id !== "Joined" && item._id !== "Documents Pending").map((item) => (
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

