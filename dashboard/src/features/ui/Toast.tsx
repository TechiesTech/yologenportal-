import { useEffect } from "react";
import { Check, X } from "lucide-react";
import type { Notice } from "../../shared/types";

interface Props {
  notice: Notice;
  onClose: () => void;
}

export default function Toast({ notice, onClose }: Props) {
  useEffect(() => {
    const timeout = window.setTimeout(onClose, 4500);
    return () => window.clearTimeout(timeout);
  }, [notice, onClose]);

  const isSuccess = notice.kind === "success";
  return (
    <div className={`fixed bottom-4 right-4 z-[80] flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-xl border px-4 py-3 text-xs shadow-xl sm:bottom-6 sm:right-6 ${isSuccess ? "border-emerald-200 bg-white text-emerald-800" : "border-rose-200 bg-white text-rose-800"}`} role="status">
      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${isSuccess ? "bg-emerald-50" : "bg-rose-50"}`}>{isSuccess ? <Check size={14} /> : <X size={14} />}</span>
      {notice.message}
      <button className="ml-2 text-slate-400 hover:text-slate-700" aria-label="Dismiss notification" onClick={onClose}><X size={15} /></button>
    </div>
  );
}
