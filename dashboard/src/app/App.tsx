import { useCallback, useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { api, tokenStore } from "../shared/api/client";
import type { Notice, PortalPage, Profile } from "../shared/types";
import AuthScreen from "../features/auth/AuthScreen";
import PasswordDialog from "../features/auth/PasswordDialog";
import CandidatesPanel from "../features/candidates/CandidatesPanel";
import Overview from "../features/dashboard/Overview";
import EmployeesPanel from "../features/employees/EmployeesPanel";
import JobsPanel from "../features/jobs/JobsPanel";
import PostersPanel from "../features/posters/PostersPanel";
import Toast from "../features/ui/Toast";
import AppHeader from "./AppHeader";
import AppSidebar from "./AppSidebar";

export default function App() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [page, setPage] = useState<PortalPage>("overview");
  const [loading, setLoading] = useState(!!tokenStore.get());
  const [notice, setNotice] = useState<Notice | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const notify = useCallback((message: string, kind: Notice["kind"] = "success") => {
    setNotice({ message, kind });
  }, []);

  const signOut = useCallback(() => {
    tokenStore.clear();
    setProfile(null);
    setPage("overview");
  }, []);

  useEffect(() => {
    if (!tokenStore.get()) {
      setLoading(false);
      return;
    }
    let active = true;
    api.me().then((user) => {
      if (active) setProfile(user);
    }).catch(() => {
      tokenStore.clear();
      if (active) setProfile(null);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  if (loading) {
    return <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-blue-50 text-xs text-slate-500"><span className="grid h-11 w-11 place-items-center rounded-xl bg-purple-700 font-bold text-white">Y</span><LoaderCircle className="animate-spin text-purple-700" size={19} />Opening your workspace…</div>;
  }
  if (!profile) return <AuthScreen onLogin={setProfile} />;

  const isAdmin = profile.role === "admin";
  const pageTitle = page === "overview" ? "Overview" : page === "jobs" ? "Opportunities" : page === "candidates" ? "Candidates" : page === "posters" ? "Posters" : "Employees";
  const navigate = (next: PortalPage) => {
    setPage(next);
    setMobileOpen(false);
  };

  return (
    <div className={`min-h-screen text-slate-800 ${page === "overview" ? "bg-[#f1f7ff]" : "bg-white"}`}>
      <AppSidebar profile={profile} page={page} isAdmin={isAdmin} mobileOpen={mobileOpen} onNavigate={navigate} onSignOut={signOut} onClose={() => setMobileOpen(false)} />
      <main className="min-h-screen md:ml-[230px]">
        <AppHeader profile={profile} pageTitle={pageTitle} onPasswordChange={() => setPasswordOpen(true)} onSignOut={signOut} onMenuOpen={() => setMobileOpen(true)} />
        <div className={`mx-auto w-full max-w-[1500px] ${page === "overview" ? "p-4 sm:p-7 lg:p-9" : "p-3 sm:p-4 lg:p-5"}`}>
          {page === "overview" && <Overview profile={profile} goTo={navigate} />}
          {page === "jobs" && <JobsPanel isAdmin={isAdmin} notify={notify} />}
          {page === "candidates" && <CandidatesPanel profile={profile} notify={notify} />}
          {page === "employees" && isAdmin && <EmployeesPanel notify={notify} />}
          {page === "posters" && isAdmin && <PostersPanel notify={notify} />}
        </div>
      </main>
      {passwordOpen && <PasswordDialog onClose={() => setPasswordOpen(false)} onChanged={() => { signOut(); notify("Password updated. Sign in again with your new password."); }} />}
      {notice && <Toast notice={notice} onClose={() => setNotice(null)} />}
    </div>
  );
}
