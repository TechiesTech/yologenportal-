import { BriefcaseBusiness, Images, LayoutDashboard, LogOut, UserRound, UsersRound, X } from "lucide-react";
import type { PortalPage, Profile } from "../shared/types";

interface Props {
  profile: Profile;
  page: PortalPage;
  isAdmin: boolean;
  mobileOpen: boolean;
  onNavigate: (page: PortalPage) => void;
  onSignOut: () => void;
  onClose: () => void;
}

export default function AppSidebar({ profile, page, isAdmin, mobileOpen, onNavigate, onSignOut, onClose }: Props) {
  const items = [
    { page: "overview" as PortalPage, label: "Overview", icon: LayoutDashboard },
    { page: "jobs" as PortalPage, label: "Opportunities", icon: BriefcaseBusiness },
    { page: "candidates" as PortalPage, label: "Candidates", icon: UserRound },
    ...(isAdmin ? [{ page: "employees" as PortalPage, label: "Employees", icon: UsersRound }] : []),
    ...(isAdmin ? [{ page: "posters" as PortalPage, label: "Posters", icon: Images }] : []),
  ];

  return (
    <>
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col bg-[#8200f5] px-4 pb-6 pt-0 text-white transition-transform md:w-[230px] ${mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}>
        <div className="relative flex w-full justify-center px-2">
          <div className="flex min-w-0 flex-col items-center">
            <img
              src="https://res.cloudinary.com/droqi9jl3/image/upload/v1792413052/White_YOLOGen_Flight_Logo_bdhwgp.png"
              alt="YOLOgen"
              className="h-auto w-24 shrink-0"
            />
            <div className="mt-1 flex w-full items-center gap-2 text-[10px] font-semibold tracking-[.18em] text-purple-200">
              <span aria-hidden="true" className="h-px flex-1 bg-purple-200/70" />
              <span>PORTAL</span>
              <span aria-hidden="true" className="h-px flex-1 bg-purple-200/70" />
            </div>
          </div>
          <button className="absolute right-0 top-1 rounded-md p-1 text-purple-100 hover:bg-white/10 md:hidden" aria-label="Close navigation" onClick={onClose}><X size={19} /></button>
        </div>
        <p className="mb-3 mt-12 px-3 text-[9px] font-bold tracking-[.18em] text-purple-200">WORKSPACE</p>
        <nav className="grid gap-1" aria-label="Main navigation">
          {items.map(({ page: itemPage, label, icon: Icon }) => <button key={itemPage} className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-left text-xs font-medium transition ${page === itemPage ? "bg-purple-950/30 text-white shadow-[inset_3px_0_0_white]" : "text-purple-100 hover:bg-white/10 hover:text-white"}`} onClick={() => onNavigate(itemPage)}><Icon size={17} />{label}</button>)}
        </nav>
        <div className="mt-auto">
          <div className="flex items-center gap-2.5 border-t border-white/20 pt-4">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-white text-xs font-semibold text-purple-800">{profile.name.slice(0, 1).toUpperCase()}</span>
            <span className="min-w-0 flex-1"><strong className="block truncate text-[11px] font-semibold">{profile.name}</strong><small className="mt-0.5 block text-[10px] capitalize text-purple-200">{profile.role === "admin" ? "Workspace admin" : profile.role}</small></span>
            <button className="rounded-md p-2 text-purple-100 hover:bg-white/10" aria-label="Sign out" title="Sign out" onClick={onSignOut}><LogOut size={16} /></button>
          </div>
        </div>
      </aside>
      {mobileOpen && <button className="fixed inset-0 z-30 bg-slate-950/40 md:hidden" aria-label="Close navigation" onClick={onClose} />}
    </>
  );
}
