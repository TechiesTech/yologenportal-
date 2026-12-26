import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { api } from "../../shared/api/client";

interface Props {
  onClose: () => void;
  onChanged: () => void;
}

const fieldClass = "mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-purple-400 focus:ring-4 focus:ring-purple-100";

export default function PasswordDialog({ onClose, onChanged }: Props) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (next !== confirm) {
      setError("The new passwords don’t match.");
      return;
    }
    setBusy(true);
    try {
      await api.changePassword(current, next);
      onChanged();
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not change password");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6" role="dialog" aria-modal="true" aria-labelledby="password-title">
        <div className="mb-5 flex items-start justify-between">
          <div><p className="mb-1 text-[10px] font-bold tracking-widest text-purple-700">ACCOUNT SECURITY</p><h2 id="password-title" className="font-serif text-2xl text-slate-900">Change password</h2></div>
          <button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Close" onClick={onClose}><X size={18} /></button>
        </div>
        <form className="grid gap-3" onSubmit={submit}>
          <label className="text-xs font-semibold text-slate-600">Current password<input className={fieldClass} type="password" required maxLength={64} autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} /></label>
          <label className="text-xs font-semibold text-slate-600">New password<input className={fieldClass} type="password" required minLength={8} maxLength={64} autoComplete="new-password" value={next} onChange={(event) => setNext(event.target.value)} /></label>
          <label className="text-xs font-semibold text-slate-600">Confirm new password<input className={fieldClass} type="password" required minLength={8} maxLength={64} autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} /></label>
          {error && <p className="text-xs text-rose-700">{error}</p>}
          <div className="mt-2 flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50" onClick={onClose}>Cancel</button>
            <button className="rounded-lg bg-purple-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-purple-800 disabled:opacity-60" disabled={busy}>{busy ? "Updating…" : "Update password"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
