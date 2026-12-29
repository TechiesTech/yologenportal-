import { ChevronLeft, ChevronRight, LoaderCircle } from "lucide-react";
import type { Candidate, UserRole } from "../../shared/types";
import { STAGE_COLORS, formatDate } from "./candidateConstants";

interface Props {
  role: UserRole;
  items: Candidate[];
  total: number;
  page: number;
  pageSize: number;
  loading: boolean;
  error: string;
  filtersActive: boolean;
  onRetry: () => void;
  onPageChange: (nextPage: number) => void;
  onSelect: (applicationId: string) => void;
}

function formatDocuments(documents?: Candidate["documents"]): string {
  const entries = Object.entries(documents || {});
  if (entries.length === 0) return "—";
  const verified = entries.filter(([, doc]) => doc?.status === "Verified").length;
  return `${verified}/${entries.length} verified`;
}

function formatHistory(history?: Candidate["history"]): string {
  if (!history || history.length === 0) return "—";
  const latest = history[history.length - 1];
  return `${latest.action} (${history.length})`;
}

export default function CandidateTable({
  role,
  items,
  total,
  page,
  pageSize,
  loading,
  error,
  filtersActive,
  onRetry,
  onPageChange,
  onSelect,
}: Props) {
  const isAdmin = role === "admin";
  const canViewSensitive = role !== "employee";

  const headings = canViewSensitive
    ? [
        "S.NO", "APPLICATION ID", "CANDIDATE NAME", "FATHER NAME",
        "MOBILE", "EMAIL", "DATE OF BIRTH", "GENDER", "JOB ID", "JOB TITLE", "STAGE",
        "COUNSELLOR", "COUNSELLOR ID", "INTERVIEW DATE", "FOLLOW-UP DATE",
        "EXPERIENCE", "QUALIFICATION", "PASSPORT NUMBER", "PASSPORT EXPIRY",
        "PAN NUMBER", "AADHAAR NUMBER", "CURRENT LOCATION", "ADDRESS",
        "MARITAL STATUS", "OVERSEAS EXPERIENCE", "LANGUAGES", "EXPECTED SALARY",
        "AVAILABLE FROM", "EMERGENCY CONTACT", "EMERGENCY MOBILE",
        "REFERRAL TYPE", "REFERRED BY", "REFERRER ID", "REFERRED AT",
        "ADDED BY", "ADDED BY ID", "ADDED ON", "CONSENT AT",
        "DOCUMENTS", "HISTORY", "INTAKE NOTES", "ACTIONS",
      ]
    : [
        "S.NO", "APPLICATION ID", "CANDIDATE NAME",
        "MOBILE", "JOB ID", "JOB TITLE", "STAGE", "COUNSELLOR", "ACTIONS",
      ];

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, totalPages);

  return (
    <>
      {error && (
        <div
          role="alert"
          className="m-4 flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"
        >
          {error}
          <button type="button" className="font-semibold underline" onClick={onRetry}>
            Try again
          </button>
        </div>
      )}

      <div className="overflow-x-auto">
        <table
          className={`w-full border-collapse text-left ${
            canViewSensitive ? "min-w-[3800px]" : "min-w-[920px]"
          }`}
        >
          <thead className="bg-slate-50">
            <tr>
              {headings.map((heading) => (
                <th
                  key={heading}
                  className={`whitespace-nowrap border-b border-slate-100 px-3 py-3 text-[10px] font-extrabold tracking-wider text-slate-600 first:pl-5 ${
                    heading === "ACTIONS" ? "pr-5 text-right" : ""
                  }`}
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={headings.length} className="h-36 text-center text-xs text-slate-500">
                  <LoaderCircle className="mr-2 inline animate-spin" size={17} />
                  Loading candidates…
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={headings.length} className="h-36 text-center text-xs text-slate-500">
                  {filtersActive
                    ? "No candidates match these filters."
                    : "No candidates yet. Add a candidate to begin your pipeline."}
                </td>
              </tr>
            ) : (
              items.map((candidate, index) => (
                <tr
                  key={candidate.application_id}
                  className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70"
                >
                  <td className="whitespace-nowrap px-3 py-3.5 pl-5 text-[10px] text-slate-500">
                    {(page - 1) * pageSize + index + 1}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3.5">
                    <button
                      type="button"
                      className="text-xs font-semibold text-purple-700 hover:underline"
                      onClick={() => onSelect(candidate.application_id)}
                    >
                      {candidate.application_id}
                    </button>
                  </td>
                  <td className="max-w-44 truncate px-3 py-3.5" title={candidate.name}>
                    <button
                      type="button"
                      className="text-left text-xs font-semibold text-slate-800 hover:text-purple-700"
                      onClick={() => onSelect(candidate.application_id)}
                    >
                      {candidate.name}
                    </button>
                  </td>
                  {canViewSensitive && (
                    <td className="max-w-40 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.father_name || ""}>
                      {candidate.father_name || "—"}
                    </td>
                  )}
                  <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                    {candidate.mobile || "—"}
                  </td>
                  {canViewSensitive && (
                    <>
                      <td className="max-w-48 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.email || ""}>
                        {candidate.email || "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                        {formatDate(candidate.date_of_birth)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                        {candidate.gender || "—"}
                      </td>
                    </>
                  )}
                  <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                    {candidate.job_id}
                  </td>
                  <td className="max-w-48 truncate px-3 py-3.5 text-xs font-medium text-slate-700" title={candidate.job_name}>
                    {candidate.job_name}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3.5">
                    <span
                      className={`rounded-md px-2 py-1.5 text-[10px] font-semibold ${
                        STAGE_COLORS[candidate.stage] ?? "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {candidate.stage}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                    {candidate.assigned_to?.name ?? "Unassigned"}
                  </td>
                  {canViewSensitive && (
                    <>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                        {candidate.assigned_to?.emp_id || "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                        {formatDate(candidate.interview_date)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                        {formatDate(candidate.follow_up_date)}
                      </td>
                      <td className="max-w-36 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.experience || ""}>
                        {candidate.experience || "—"}
                      </td>
                      <td className="max-w-40 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.qualification || ""}>
                        {candidate.qualification || "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs uppercase text-slate-600">
                        {candidate.passport_number?.toUpperCase() || "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                        {formatDate(candidate.passport_expiry)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs uppercase text-slate-600">
                        {candidate.pan_number?.toUpperCase() || "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                        {candidate.aadhar_number || "—"}
                      </td>
                      <td className="max-w-36 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.current_location || ""}>
                        {candidate.current_location || "—"}
                      </td>
                      <td className="max-w-48 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.address || ""}>
                        {candidate.address || "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                        {candidate.marital_status || "—"}
                      </td>
                      <td className="max-w-40 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.overseas_experience || ""}>
                        {candidate.overseas_experience || "—"}
                      </td>
                      <td className="max-w-36 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.languages || ""}>
                        {candidate.languages || "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                        {candidate.expected_salary || "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                        {formatDate(candidate.available_from)}
                      </td>
                      <td className="max-w-36 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.emergency_name || ""}>
                        {candidate.emergency_name || "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                        {candidate.emergency_mobile || "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                        {candidate.referred_by?.type || "—"}
                      </td>
                      <td className="max-w-36 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.referred_by?.name || ""}>
                        {candidate.referred_by?.name || "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                        {candidate.referred_by?.referrer_id || "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                        {formatDate(candidate.referred_by?.referred_at)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                        {candidate.created_by?.name || "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                        {candidate.created_by?.emp_id || "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                        {formatDate(candidate.created_at)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                        {formatDate(candidate.consent_at)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-600">
                        {formatDocuments(candidate.documents)}
                      </td>
                      <td className="max-w-44 truncate px-3 py-3.5 text-xs text-slate-600" title={formatHistory(candidate.history)}>
                        {formatHistory(candidate.history)}
                      </td>
                      <td className="max-w-48 truncate px-3 py-3.5 text-xs text-slate-600" title={candidate.notes || ""}>
                        {candidate.notes || "—"}
                      </td>
                    </>
                  )}
                  <td className="whitespace-nowrap px-3 py-3.5 pr-5 text-right">
                    {isAdmin && !candidate.assigned_to ? (
                      <button
                        type="button"
                        className="rounded-md bg-purple-700 px-2.5 py-1.5 text-[10px] font-semibold text-white hover:bg-purple-800"
                        onClick={() => onSelect(candidate.application_id)}
                      >
                        Assign
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="rounded-md border border-slate-200 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600 hover:border-purple-200 hover:text-purple-700"
                        onClick={() => onSelect(candidate.application_id)}
                      >
                        View
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex min-h-14 items-center justify-between border-t border-slate-100 px-4 text-[10px] text-slate-500 sm:px-5">
        <span>
          {total === 0
            ? "No results"
            : `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total} candidates`}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40"
            aria-label="Previous page"
            disabled={page <= 1 || loading}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft size={15} />
          </button>
          <span>
            {currentPage} / {totalPages}
          </span>
          <button
            type="button"
            className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40"
            aria-label="Next page"
            disabled={page >= totalPages || loading}
            onClick={() => onPageChange(page + 1)}
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </>
  );
}

