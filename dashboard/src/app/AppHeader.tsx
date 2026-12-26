import { useState } from "react";
import { ChevronDown, LockKeyhole, LogOut, Menu } from "lucide-react";
import type { Profile } from "../shared/types";

interface Props {
  profile: Profile;
  pageTitle: string;
  onPasswordChange: () => void;
  onSignOut: () => void;
  onMenuOpen: () => void;
}

export default function AppHeader({ profile, pageTitle, onPasswordChange, onSignOut, onMenuOpen }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-blue-100 bg-white/95 px-4 backdrop-blur sm:px-7">
      <div className="flex items-center gap-2">
        <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden" aria-label="Open navigation" onClick={onMenuOpen}><Menu size={19} /></button>
        <div className="flex items-center gap-2 text-xs"><span className="text-slate-400">Workspace</span><span className="text-slate-300">/</span><strong className="text-slate-800">{pageTitle}</strong></div>
      </div>
      <div className="flex items-center gap-3">
        <div className="relative">
          <button className="flex items-center gap-2 border-l border-slate-100 pl-3 text-left" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen}>
            <span className="grid h-8 w-8 place-items-center rounded-full bg-purple-50 text-xs font-semibold text-purple-800">{profile.name.slice(0, 1).toUpperCase()}</span>
            <span className="hidden sm:block"><strong className="block max-w-36 truncate text-[11px] font-semibold text-slate-800">{profile.name}</strong><small className="mt-0.5 block text-[9px] capitalize text-slate-500">{profile.emp_id ?? profile.role}</small></span>
            <ChevronDown className={`text-slate-400 transition ${menuOpen ? "rotate-180" : ""}`} size={14} />
          </button>
          {menuOpen && <div className="absolute right-0 top-12 z-30 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
            <div className="border-b border-slate-100 px-3 py-2.5"><strong className="block truncate text-xs text-slate-800">{profile.name}</strong><span className="mt-1 block truncate text-[10px] text-slate-500">{profile.email}</span></div>
            <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs text-slate-700 hover:bg-slate-50" onClick={() => { onPasswordChange(); setMenuOpen(false); }}><LockKeyhole size={15} />Change password</button>
            <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs text-slate-700 hover:bg-slate-50" onClick={onSignOut}><LogOut size={15} />Sign out</button>
          </div>}
        </div>
      </div>
    </header>
  );
}
