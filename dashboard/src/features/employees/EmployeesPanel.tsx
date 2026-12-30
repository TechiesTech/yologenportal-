import { useCallback, useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight, CircleX, LoaderCircle, Search, UserRoundCheck } from "lucide-react";
import { api } from "../../shared/api/client";
import type { Employee, EmployeeOverviewItem, EmployeeRole, EmployeeStatus } from "../../shared/types";

const tabs: Array<{ label: string; value: EmployeeStatus }> = [
  { label: "Pending", value: "pending" },
  { label: "Active", value: "active" },
  { label: "Inactive", value: "disabled" },
  { label: "Rejected", value: "rejected" },
];
const statusTabs: Array<{ label: string; value: EmployeeStatus | "all" }> = [
  { label: "All", value: "all" },
  ...tabs,
];
const statusColor: Record<EmployeeStatus, string> = {
  pending: "bg-amber-50 text-amber-800",
  active: "bg-emerald-50 text-emerald-700",
  disabled: "bg-slate-100 text-slate-600",
  rejected: "bg-rose-50 text-rose-700",
};

function toLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

interface Props {
  notify: (message: string, kind?: "success" | "error") => void;
}

export default function EmployeesPanel({ notify }: Props) {
  const [status, setStatus] = useState<EmployeeStatus | "all">("all");
  const [role, setRole] = useState<EmployeeRole | "">("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ items: Employee[]; total: number }>({ items: [], total: 0 });
  const [overview, setOverview] = useState<EmployeeOverviewItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [overviewError, setOverviewError] = useState("");
  const [workingId, setWorkingId] = useState("");
  const [approveEmployee, setApproveEmployee] = useState<Employee | null>(null);
  const [approvalRole, setApprovalRole] = useState<EmployeeRole | "">("");
  const [joiningDate, setJoiningDate] = useState(toLocalDate(new Date()));
  const [error, setError] = useState("");

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const loadOverview = useCallback(async () => {
    setOverviewError("");
    try {
      setOverview(await api.employeeOverview());
    } catch (cause) {
      setOverviewError(cause instanceof Error ? cause.message : "Unable to load team summary");
    }
  }, []);

  const load = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const response = await api.employees({
        status: status === "all" ? undefined : status,
        role: role || undefined,
        search: search || undefined,
        page,
      });
      setResult({ items: response.items, total: response.total });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load employees");
    } finally {
      setBusy(false);
    }
  }, [page, role, search, status]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { void loadOverview(); }, [loadOverview]);

  async function perform(id: string, action: () => Promise<unknown>, message: string) {
    setWorkingId(id);
    try {
      await action();
      notify(message);
      if (result.items.length === 1 && page > 1) setPage(page - 1);
      else await load();
      await loadOverview();
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : "Action failed", "error");
    } finally {
      setWorkingId("");
    }
  }

  function approve(employee: Employee) {
    setApproveEmployee(employee);
    setApprovalRole("");
    setJoiningDate(toLocalDate(new Date()));
  }

  async function confirmApprove() {
    if (!approveEmployee || !approvalRole) return;
    const selected = approveEmployee;
    const selectedRole = approvalRole;
    setApproveEmployee(null);
    await perform(selected.id, () => api.approveEmployee(selected.id, joiningDate, selectedRole), `${selected.name} is now an active ${selectedRole}`);
  }

  const totalPages = Math.max(1, Math.ceil(result.total / 20));
  const countFor = (employeeStatus: EmployeeStatus) =>
    overview.filter((item) => item.status === employeeStatus).reduce((total, item) => total + item.count, 0);
  const totalStaff = overview.reduce((total, item) => total + item.count, 0);
  const latestJoiningDate = new Date();
  latestJoiningDate.setDate(latestJoiningDate.getDate() + 90);

  return (
    <section className="w-full">
      <div className="flex flex-col justify-between gap-3 px-1 py-2 sm:flex-row sm:items-start sm:py-3">
        <div><p className="mb-1 text-[10px] font-bold tracking-[.18em] text-purple-700">TEAM ACCESS</p><h2 className="font-serif text-2xl text-slate-900">Employees & permissions</h2><p className="mt-1 text-xs text-slate-500">Review requests and manage your recruitment team.</p></div>
        <div className="inline-flex items-center gap-2 self-start rounded-lg border border-purple-100 bg-purple-50 px-3 py-2 text-xs font-medium text-purple-800"><UserRoundCheck size={16} /> Team directory</div>
      </div>
      {overviewError && <p className="border-t border-amber-100 bg-amber-50 px-5 py-2.5 text-xs text-amber-800">Team summary is unavailable: {overviewError}</p>}
      <div className="grid grid-cols-2 gap-2 border-t border-slate-100 py-2 sm:grid-cols-4">
        {tabs.map((tab) => <article key={tab.value} className="rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-2"><span className="text-[10px] font-medium text-slate-500">{tab.label} accounts</span><strong className="mt-0.5 block text-lg font-semibold text-slate-900">{countFor(tab.value)}</strong></article>)}
      </div>
      <div className="flex gap-4 overflow-x-auto border-b border-slate-100 px-1" role="tablist" aria-label="Employee status">
        {statusTabs.map((tab) => <button key={tab.value} className={`relative flex min-h-11 shrink-0 items-center gap-2 text-xs ${status === tab.value ? "font-semibold text-purple-800 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-purple-700" : "text-slate-500 hover:text-slate-800"}`} role="tab" aria-selected={status === tab.value} onClick={() => { setStatus(tab.value); setPage(1); }}>{tab.label}<span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] text-slate-600">{tab.value === "all" ? totalStaff : countFor(tab.value)}</span></button>)}
      </div>
      <div className="flex flex-nowrap gap-1.5 overflow-x-auto border-b border-slate-100 bg-white px-2 py-2">
        <label className="flex h-8 min-w-[180px] flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-slate-400 focus-within:border-purple-400"><Search size={15} /><input aria-label="Search team members" className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400" placeholder="Search by name, ID, email or mobile…" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} /></label>
        <label className="flex h-8 shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-500 focus-within:border-purple-400"><span className="font-semibold">Role</span><select className="min-w-24 bg-transparent text-xs text-slate-700 outline-none" aria-label="Filter by team role" value={role} onChange={(event) => { setRole(event.target.value as EmployeeRole | ""); setPage(1); }}><option value="">All roles</option><option value="employee">Employee</option><option value="counsellor">Counsellor</option></select></label>
      </div>
      {error && <div className="my-2 flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">{error}<button className="font-semibold underline" onClick={() => void load()}>Try again</button></div>}
      <div className="max-h-[calc(100vh-18rem)] overflow-auto rounded-md border border-slate-200/80 bg-white">
        <table className="w-full min-w-[1100px] border-collapse text-left">
          <thead className="bg-slate-50"><tr>{["S.NO", "NAME", "EMPLOYEE ID", "EMAIL", "MOBILE", "ROLE", "STATUS", "ACTIONS"].map((heading) => <th key={heading} className={`sticky top-0 z-10 border-b border-slate-200 bg-slate-50 px-2.5 py-2 text-[10px] font-extrabold tracking-wider text-slate-600 first:pl-3 ${heading === "ACTIONS" ? "text-right" : ""}`}>{heading}</th>)}</tr></thead>
          <tbody>
            {busy ? <tr><td colSpan={8} className="h-24 text-center text-xs text-slate-500"><LoaderCircle className="mr-2 inline animate-spin" size={17} />Loading team…</td></tr> :
              result.items.length === 0 ? <tr><td colSpan={8} className="h-24 text-center text-xs text-slate-500">{status === "all" ? "No team members to show." : `No ${status} team members to show.`}</td></tr> :
                result.items.map((employee, index) => <tr key={employee.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
                  <td className="px-2.5 py-2.5 pl-3 text-[10px] text-slate-500">{(page - 1) * 20 + index + 1}</td>
                  <td className="px-2.5 py-2.5 text-xs font-semibold text-slate-800">{employee.name}</td>
                  <td className="px-2.5 py-2.5 text-xs text-slate-600">{employee.emp_id || "Not assigned"}</td>
                  <td className="px-2.5 py-2.5 text-xs text-slate-700">{employee.email}</td>
                  <td className="px-2.5 py-2.5 text-xs text-slate-600">{employee.mobile || "—"}</td>
                  <td className="px-2.5 py-2.5">{employee.status === "active" || employee.status === "disabled" ? <select className="rounded-md border-0 bg-slate-100 px-2 py-1.5 text-[10px] font-semibold text-slate-700 outline-none" aria-label={`Role for ${employee.name}`} value={employee.role} disabled={workingId === employee.id} onChange={(event) => void perform(employee.id, () => api.changeEmployeeRole(employee.id, event.target.value as "employee" | "counsellor"), "Team role updated")}><option value="employee">Employee</option><option value="counsellor">Counsellor</option></select> : <span className="text-xs text-slate-500">{employee.status === "pending" ? "Assign on approval" : "Not assigned"}</span>}</td>
                  <td className="px-2.5 py-2.5"><span className={`rounded-md px-2 py-1.5 text-[10px] font-semibold capitalize ${statusColor[employee.status]}`}>{employee.status === "disabled" ? "Inactive" : employee.status === "active" ? "Active" : employee.status}</span></td>
                  <td className="px-3 py-2.5 text-right">{employee.status === "pending" ? <div className="flex items-center justify-end gap-1"><button className="inline-flex items-center gap-1 rounded-md border border-emerald-100 bg-emerald-50 px-2.5 py-2 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50" disabled={workingId === employee.id} onClick={() => approve(employee)}><Check size={14} /> Approve</button><button className="rounded-md p-2 text-rose-600 hover:bg-rose-50 disabled:opacity-50" title="Reject request" aria-label={`Reject ${employee.name}`} disabled={workingId === employee.id} onClick={() => void perform(employee.id, () => api.rejectEmployee(employee.id), "Registration request rejected")}><CircleX size={16} /></button></div> :
                    employee.status === "active" || employee.status === "disabled" ? <button className="rounded-md border border-slate-200 px-2.5 py-2 text-[10px] font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50" disabled={workingId === employee.id} onClick={() => void perform(employee.id, () => api.changeEmployeeStatus(employee.id, employee.status === "active" ? "disabled" : "active"), employee.status === "active" ? "Employee disabled" : "Employee enabled")}>{employee.status === "active" ? "Disable" : "Enable"}</button> : <span className="text-slate-400">—</span>}</td>
                </tr>)}
          </tbody>
        </table>
      </div>
      <div className="flex min-h-11 items-center justify-between border-t border-slate-100 px-2 text-[10px] text-slate-500"><span>{result.total === 0 ? "No results" : `${(page - 1) * 20 + 1}–${Math.min(page * 20, result.total)} of ${result.total} people`}</span><div className="flex items-center gap-2"><button className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40" aria-label="Previous page" disabled={page <= 1 || busy} onClick={() => setPage(page - 1)}><ChevronLeft size={15} /></button><span>{page} / {totalPages}</span><button className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40" aria-label="Next page" disabled={page >= totalPages || busy} onClick={() => setPage(page + 1)}><ChevronRight size={15} /></button></div></div>
      {approveEmployee && <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) setApproveEmployee(null); }}>
        <section className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6" role="dialog" aria-modal="true" aria-labelledby="approve-title">
          <div className="flex items-start justify-between"><div><p className="mb-1 text-[10px] font-bold tracking-widest text-purple-700">APPROVE REQUEST</p><h2 id="approve-title" className="font-serif text-2xl text-slate-900">Welcome {approveEmployee.name.split(" ")[0]}</h2></div><button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Close" onClick={() => setApproveEmployee(null)}><CircleX size={18} /></button></div>
          <p className="my-4 text-xs leading-5 text-slate-600">Choose their role and joining date to create an employee ID and activate the account.</p>
          <label className="mb-4 block max-w-56 text-xs font-semibold text-slate-600">Role<select className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-purple-400 focus:ring-4 focus:ring-purple-100" required value={approvalRole} onChange={(event) => setApprovalRole(event.target.value as EmployeeRole | "")}><option value="">Select role</option><option value="employee">Employee</option><option value="counsellor">Counsellor</option></select></label>
          <label className="block max-w-56 text-xs font-semibold text-slate-600">Joining date<input className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-purple-400 focus:ring-4 focus:ring-purple-100" type="date" min="2000-01-01" max={toLocalDate(latestJoiningDate)} value={joiningDate} onChange={(event) => setJoiningDate(event.target.value)} /></label>
          <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4"><button className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50" onClick={() => setApproveEmployee(null)}>Cancel</button><button className="rounded-lg bg-purple-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-purple-800 disabled:opacity-60" disabled={!joiningDate || !approvalRole || !!workingId} onClick={() => void confirmApprove()}>{workingId ? "Approving…" : "Approve"}</button></div>
        </section>
      </div>}
    </section>
  );
}
