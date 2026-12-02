import { RunningIcon } from "../../components/common/RunningIcon";
import { notify } from "../../lib/notifications";
import { Footer } from "../../components/common/Footer";
import { useState, type FormEvent } from "react";
import {
  Eye, EyeOff, Check, Dumbbell, TrendingUp,
  KeyRound,
  Mail,
} from "lucide-react";
import { Button } from "../../components/ui/button";
import { Field } from "../../components/common/Field";
import { Feedback } from "../../components/common/Feedback";
import { useApi } from "../../lib/api-context";

type AuthResponse = {
  data: {
    user: { id: string; email: string; name: string; avatarId?: string };
  };
};

export const AuthPage = ({ mode, onModeChange, onHome, onAuthenticated }: { mode: "login" | "register"; onModeChange: (mode: "login" | "register") => void; onHome?: () => void; onAuthenticated?: () => void }) => {
  const { api, setSession } = useApi();
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (mode === "register" && password !== confirmPassword) { setError("Passwords do not match."); return; }
    if (mode === "register" && !checks.every((check) => check.valid)) { setError("Please meet all password requirements below."); return; }
    setLoading(true);
    setError(null);
    try {
      const path = mode === "login" ? "/auth/login" : "/auth/register";
      const result = await api.request<AuthResponse>(path, {
        method: "POST",
        body: JSON.stringify(
          mode === "login" ? { email: email.trim(), password } : { email: email.trim(), password, name: name.trim() },
        ),
      });
      onAuthenticated?.();
      setSession(result.data.user);
      notify.success(mode === "register" ? "Account created. Welcome to Laurdo." : "Welcome back.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to authenticate");
    } finally {
      setLoading(false);
    }
  };

  const checks = [
    { label: "6+ characters", valid: password.length >= 6 },
    { label: "Uppercase", valid: /[A-Z]/.test(password) },
    { label: "Lowercase", valid: /[a-z]/.test(password) },
    { label: "Number", valid: /[0-9]/.test(password) },
    { label: "Special character", valid: /[^A-Za-z0-9]/.test(password) },
  ];
  return <div className="auth-shell">
    <header className="auth-header site-topbar"><div className="site-topbar-inner app-container"><button type="button" className="nav-wordmark" onClick={onHome} aria-label="Laurdo home">laurdo</button><nav className="auth-header-nav" aria-label="Account navigation">{onHome && <button type="button" className="auth-home-link" onClick={onHome}>Home</button>}<button type="button" className={mode === "login" ? "auth-nav-active" : ""} aria-current={mode === "login" ? "page" : undefined} onClick={() => { onModeChange("login"); setError(null); }}>Sign in</button><button type="button" className={`auth-nav-register ${mode === "register" ? "auth-nav-active" : ""}`} aria-current={mode === "register" ? "page" : undefined} onClick={() => { onModeChange("register"); setError(null); }}>Create account</button></nav></div></header>
    <main className="auth-layout">
    <section className="auth-story"><div><p className="auth-story-kicker">YOUR PERSONAL TRAINING JOURNAL</p><h1>Train with intent.<br /><span>Grow every day.</span></h1><p>Bring your workouts, runs, and nutrition together. See the progress that comes from showing up.</p><div className="auth-feature-list">{[{ icon: Dumbbell, text: "Make every session count", detail: "Plan workouts and record each set." }, { icon: RunningIcon, text: "Find your running rhythm", detail: "Keep your distance, time, and pace together." }, { icon: TrendingUp, text: "See how far you’ve come", detail: "Follow your strength and weekly consistency." }].map(({ icon: Icon, text, detail }) => <div key={text}><span className="auth-feature-icon"><Icon size={20} /></span><span><strong>{text}</strong><small>{detail}</small></span></div>)}</div></div></section>
    <section className="auth-form-section"><div className="auth-form-wrap">
      <div className="mb-7"><p className="eyebrow">{mode === "login" ? "YOUR TRAINING JOURNAL" : "JOIN LAURDO"}</p><h2 className="mt-3 text-3xl font-bold tracking-tight">{mode === "login" ? "Welcome back." : "Start your journey."}</h2><p className="mt-3 text-sm leading-6 text-muted">{mode === "login" ? "Sign in to your training journal." : "Create your account and start tracking your first session."}</p></div>

      <form onSubmit={submit} className="mt-6 space-y-5">
        <fieldset disabled={loading} className="space-y-5">
          {mode === "register" && <Field label="Your name" value={name} onChange={(event) => setName(event.target.value)} placeholder="What should we call you?" autoComplete="name" maxLength={100} required />}
          <Field label="Email address" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" autoCapitalize="none" spellCheck={false} required />
          <div className="auth-password"><Field label="Password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === "register" ? "Create a strong password" : "Enter your password"} autoComplete={mode === "register" ? "new-password" : "current-password"} required /><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
          {mode === "register" && <><div className="auth-password-checks">{checks.map((check) => <span key={check.label} className={check.valid ? "valid" : ""}><Check size={12} />{check.label}</span>)}</div><Field label="Confirm password" type={showPassword ? "text" : "password"} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Re-enter your password" autoComplete="new-password" required /></>}
        </fieldset>
        <Feedback error={error} />
        <Button className="w-full" type="submit" disabled={loading}>{loading ? mode === "login" ? "Signing in…" : "Creating account…" : mode === "login" ? "Sign in" : "Create account"}</Button>
      </form>
      <p className="auth-mode-switch">{mode === "login" ? "New to Laurdo?" : "Already have an account?"} <button type="button" onClick={() => { onModeChange(mode === "login" ? "register" : "login"); setError(null); setPassword(""); setConfirmPassword(""); setShowPassword(false); }}>{mode === "login" ? "Create an account" : "Sign in"}</button></p>
      <div className="auth-trust"><KeyRound size={14} /><span>Your journal. Your account.</span><Mail size={14} /></div>
    </div></section>
    </main>
    <Footer />
  </div>;
};
