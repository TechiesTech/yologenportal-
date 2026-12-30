import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, ShieldCheck, UsersRound } from "lucide-react";
import { api, tokenStore } from "../../shared/api/client";
import type { Profile } from "../../shared/types";
import CharacterScene from "./CharacterScene";

type AuthMode = "login" | "register" | "forgot" | "reset";

interface Props {
  onLogin: (profile: Profile) => void;
}

const fieldBaseClass = "min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-purple-400 focus:ring-4 focus:ring-purple-100";
const fieldClass = `mt-1.5 ${fieldBaseClass}`;

export default function AuthScreen({ onLogin }: Props) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [focusedField, setFocusedField] = useState<"email" | "password" | "name" | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "register") {
        const result = await api.register({
          name, email: username, mobile, password,
        });
        setNotice(result.message);
        setMode("login");
        setPassword("");
      } else if (mode === "forgot") {
        const result = await api.forgotPassword(username);
        setNotice(result.message);
        setMode("reset");
      } else if (mode === "reset") {
        if (password !== confirmPassword) {
          setError("The new passwords don’t match.");
          return;
        }
        const result = await api.resetPassword(username, otp, password);
        setNotice(result.message);
        setMode("login");
        setPassword("");
        setConfirmPassword("");
        setOtp("");
      } else {
        const session = await api.login(username, password);
        tokenStore.set(session.access_token);
        onLogin(await api.me());
      }
    } catch (cause) {
      if (mode === "login") tokenStore.clear();
      setError(cause instanceof Error ? cause.message : "Unable to complete your request");
    } finally {
      setBusy(false);
    }
  }

  const heading = {
    login: "Welcome back",
    register: "Request an account",
    forgot: "Reset your password",
    reset: "Enter your reset code",
  }[mode];
  const subheading = {
    login: "Sign in to pick up where your team left off.",
    register: "An admin will assign your role and review your access request.",
    forgot: "We’ll email a one-time code if the account is active.",
    reset: "Enter the 6-digit code sent to your registered email.",
  }[mode];
  const identifierLabel = mode === "register"
    ? "Work email"
    : "Work email or employee ID";
  const isPasswordStep = mode === "login" || mode === "register" || mode === "reset";
  const characterMood = busy
    ? "loading"
    : error
      ? "error"
      : focusedField === "password"
        ? showPassword ? "password-visible" : "password-hidden"
        : showPassword
          ? "password-visible"
        : focusedField
          ? "email"
          : mode === "register"
            ? "signup"
            : mode === "forgot" || mode === "reset"
              ? "forgot"
              : "idle";

  function switchMode(next: AuthMode) {
    setMode(next);
    setFocusedField(null);
    setShowPassword(false);
    setShowConfirmPassword(false);
    setError("");
    setNotice("");
  }

  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[.88fr_1.12fr]">
      <section className="relative flex h-[280px] flex-col overflow-hidden bg-[#edf4ff] px-6 py-5 text-slate-900 sm:h-[330px] lg:min-h-screen lg:justify-between lg:px-[9%] lg:py-9">
        <div className="pointer-events-none absolute -right-40 top-[18%] h-[500px] w-[500px] rounded-full border border-purple-200/70" />
        <div className="pointer-events-none absolute -right-28 top-[25%] h-[370px] w-[370px] rounded-full border border-purple-200/60" />
        <div className="relative z-10 flex justify-center">
          <img
            src="https://res.cloudinary.com/droqi9jl3/image/upload/v1798444093/Yologen_Purple_Wordmark_Logo_um5tkl.png"
            alt="YOLOgen Recruitment"
            className="h-auto w-36"
          />
        </div>
        <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center py-1 lg:py-5">
          <CharacterScene mood={characterMood} />
        </div>
        <div className="relative z-10 hidden max-w-lg lg:block">
          <p className="mb-3 flex items-center gap-2 text-[10px] font-bold tracking-[.2em] text-purple-700"><span className="h-px w-5 bg-purple-700" />PEOPLE FIRST, ALWAYS</p>
          <p className="text-sm leading-7 text-slate-600">Bring opportunities and the people who make them happen into one thoughtful workspace.</p>
        </div>
        <div className="relative z-10 hidden justify-between gap-3 text-[10px] text-slate-500 lg:flex"><span>© {new Date().getFullYear()} YOLO Recruitment</span><span>Made for people, not paperwork.</span></div>
      </section>

      <section className="flex min-h-[calc(100vh-280px)] flex-col items-center justify-center bg-white px-6 py-9 sm:min-h-[calc(100vh-330px)] sm:px-10 lg:min-h-screen">
        <div className="w-full max-w-md">
          <div className="mb-7">
            <span className="mb-5 grid h-10 w-10 place-items-center rounded-xl border border-purple-100 bg-purple-50 text-purple-700">
              {mode === "login" ? <ShieldCheck size={20} /> : mode === "register" ? <UsersRound size={20} /> : <LockKeyhole size={20} />}
            </span>
            <p className="mb-1 text-[10px] font-bold tracking-[.18em] text-purple-700">{mode === "login" ? "YOUR WORKSPACE AWAITS" : mode === "register" ? "JOIN THE TEAM" : "ACCOUNT RECOVERY"}</p>
            <h2 className="font-serif text-3xl text-slate-900">{heading}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">{subheading}</p>
          </div>

          <form onSubmit={submit} className="grid gap-4">
            {mode === "register" && <>
              <label className="text-xs font-semibold text-slate-700">Full name<input className={fieldClass} required minLength={2} maxLength={50} autoComplete="name" value={name} onFocus={() => setFocusedField("name")} onBlur={() => setFocusedField(null)} onChange={(event) => setName(event.target.value)} placeholder="Your name" /></label>
              <label className="text-xs font-semibold text-slate-700">Mobile number<input className={fieldClass} required type="tel" pattern="[6-9][0-9]{9}" title="Enter a 10-digit Indian mobile number" autoComplete="tel" value={mobile} onChange={(event) => setMobile(event.target.value)} placeholder="10-digit mobile number" /></label>
            </>}
            <label className="text-xs font-semibold text-slate-700">{identifierLabel}<input className={fieldClass} required type={mode === "register" ? "email" : "text"} autoComplete="username" value={username} onFocus={() => setFocusedField("email")} onBlur={() => setFocusedField(null)} onChange={(event) => setUsername(event.target.value)} placeholder={mode === "register" ? "you@company.com" : "you@company.com or YG..."} /></label>
            {mode === "reset" && <label className="text-xs font-semibold text-slate-700">6-digit email code<input className={fieldClass} required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" /></label>}
            {isPasswordStep && <label className="text-xs font-semibold text-slate-700">{mode === "reset" ? "New password" : "Password"}<span className="relative mt-1.5 block"><input className={`${fieldBaseClass} pr-11`} required type={showPassword ? "text" : "password"} minLength={mode === "register" || mode === "reset" ? 8 : undefined} maxLength={64} autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onFocus={() => setFocusedField("password")} onBlur={() => setFocusedField(null)} onChange={(event) => setPassword(event.target.value)} placeholder={mode === "login" ? "Enter your password" : "At least 8 characters"} /><button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-purple-700" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>}
            {mode === "reset" && <label className="text-xs font-semibold text-slate-700">Confirm new password<span className="relative mt-1.5 block"><input className={`${fieldBaseClass} pr-11`} required type={showConfirmPassword ? "text" : "password"} minLength={8} maxLength={64} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter the new password again" /><button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-purple-700" onClick={() => setShowConfirmPassword((visible) => !visible)} aria-label={showConfirmPassword ? "Hide confirmation password" : "Show confirmation password"} aria-pressed={showConfirmPassword}>{showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>}
            {mode === "login" && <div className="-mt-2 text-right"><button type="button" className="text-xs font-semibold text-purple-700 hover:underline" onClick={() => switchMode("forgot")}>Forgot password?</button></div>}
            {error && <p className="text-xs leading-5 text-rose-700">{error}</p>}
            {notice && <p className="text-xs leading-5 text-emerald-700">{notice}</p>}
            <button className="mt-1 flex min-h-11 items-center justify-between rounded-lg bg-purple-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-purple-800 disabled:opacity-60" disabled={busy}>
              {busy ? <><LoaderCircle className="animate-spin" size={17} />Please wait…</> : <>{mode === "login" ? "Sign in to workspace" : mode === "register" ? "Send account request" : mode === "forgot" ? "Email reset code" : "Reset password"}<ArrowRight size={17} /></>}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-500">
            {mode === "login" ? "New to the team?" : mode === "register" ? "Already have an account?" : mode === "reset" ? "Need another code?" : "Remember your password?"}
            <button className="ml-1 font-semibold text-purple-700 hover:underline" onClick={() => switchMode(mode === "login" ? "register" : mode === "reset" ? "forgot" : "login")}>
              {mode === "login" ? "Request access" : mode === "register" ? "Sign in" : mode === "reset" ? "Request a new code" : "Sign in"}
            </button>
          </p>
          <div className="mt-9 flex items-center justify-center gap-2 text-[10px] text-slate-400"><LockKeyhole size={14} />Your account is protected with secure sign-in.</div>
        </div>
        <p className="mt-10 text-[10px] text-slate-400 lg:hidden">© {new Date().getFullYear()} YOLO Recruitment</p>
      </section>
    </main>
  );
}
