import { LaurdoMark } from "../../components/common/LaurdoMark";
import { LanguageSelector } from "../../components/common/LanguageSelector";
import { useLanguage } from "../../lib/language";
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

export const AuthPage = ({ mode, onModeChange, onHome, onAuthenticated }: { mode: "login" | "register"; onModeChange: (mode: "login" | "register") => void; onHome?: () => void; onAuthenticated?: (newAccount: boolean) => void }) => {
  const { api, setSession } = useApi();
  const { t } = useLanguage();
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (mode === "register" && password !== confirmPassword) { setError(t("Passwords do not match.")); return; }
    if (mode === "register" && !checks.every((check) => check.valid)) { setError(t("Please meet all password requirements below.")); return; }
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
      onAuthenticated?.(mode === "register");
      setSession(result.data.user);
      notify.success(t(mode === "register" ? "Account created. Welcome to Laurdo." : "Welcome back."));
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
  return <div className="flex min-h-dvh flex-col bg-paper ">
    <header className="site-topbar bg-canvas"><div className="site-topbar-inner mx-auto flex min-h-19 w-[min(1120px,calc(100%_-_64px))] items-center max-[800px]:min-h-17 max-[800px]:w-full max-[800px]:px-4 max-[359px]:px-3"><button type="button" className="inline-flex shrink-0 items-center gap-2 text-[28px] leading-none font-extrabold tracking-[-.07em] text-accent no-underline max-lg:text-[26px] max-md:text-[28px] max-[480px]:text-[22px]" onClick={onHome} aria-label="Laurdo home"><LaurdoMark className="size-8 max-[480px]:size-6" /> <span className="max-[380px]:sr-only">laurdo</span></button><nav className="ml-auto flex h-full shrink-0 items-center justify-end gap-2 max-[480px]:gap-0 max-[480px]:[&>label>svg]:hidden" aria-label={t("Account navigation")}><LanguageSelector />{onHome && <button type="button" className="inline-flex min-h-11 items-center justify-center rounded-[7px] px-3.5 text-[13px] font-semibold text-muted hover:text-moss max-lg:ml-auto max-[480px]:hidden" onClick={onHome}>{t("Home")}</button>}<button type="button" className={`inline-flex min-h-11 items-center justify-center rounded-[7px] px-3.5 text-[13px] font-[650] text-muted hover:bg-soft hover:text-ink max-[480px]:px-1.5 max-[480px]:text-[11px] ${mode === "login" ? "bg-soft text-ink" : ""}`} aria-current={mode === "login" ? "page" : undefined} onClick={() => { onModeChange("login"); setError(null); }}>{t("Sign in")}</button><button type="button" className={`inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full bg-action px-3.5 text-[13px] font-[650] text-on-bright hover:brightness-95 max-[480px]:px-1.5 max-[480px]:text-[11px]`} aria-current={mode === "register" ? "page" : undefined} onClick={() => { onModeChange("register"); setError(null); }}>{t("Create account")}</button></nav></div></header>
    <main className="mx-auto grid w-[min(calc(100%-64px),1120px)] flex-1 grid-cols-[minmax(0,1fr)_minmax(380px,470px)] items-center gap-20 py-17.5 max-lg:flex max-lg:w-full max-lg:justify-center max-lg:px-6 max-lg:py-12 max-[380px]:px-5 max-[380px]:py-9">
    <section className="flex justify-center max-lg:hidden"><div className="w-full"><p className="text-[10px] font-extrabold tracking-[.16em] text-moss">{t('YOUR PERSONAL TRAINING JOURNAL')}</p><h1 className="my-5 mb-6 text-[clamp(44px,4.5vw,62px)] leading-[1.08] font-bold tracking-[-.045em]">{t('Train with intent.')}<br /><span className="text-moss">{t('Grow every day.')}</span></h1><p className="max-w-102.5 text-[15px] leading-[1.75] text-muted">{t('Bring your workouts, runs, and nutrition together. See the progress that comes from showing up.')}</p><div className="mt-10 flex flex-col gap-5">{[{ icon: Dumbbell, text: "Make every session count", detail: "Plan workouts and record each set." }, { icon: RunningIcon, text: "Find your running rhythm", detail: "Keep your distance, time, and pace together." }, { icon: TrendingUp, text: "See how far you’ve come", detail: "Follow your strength and weekly consistency." }].map(({ icon: Icon, text, detail }) => <div className="flex items-center gap-4 text-[13px] text-muted" key={text}><span className="grid size-11 shrink-0 place-items-center bg-accent-soft text-moss"><Icon size={20} /></span><span><strong className="block text-sm font-semibold text-ink">{t(text)}</strong><small className="mt-1.25 block text-xs leading-[1.6] text-muted">{t(detail)}</small></span></div>)}</div></div></section>
    <section className="flex min-w-0 justify-center max-lg:w-full max-lg:max-w-90"><div className="w-full rounded-[14px] border border-line bg-surface p-10 shadow-[0_24px_70px_#0000000a] [&_input]:rounded-[10px] [&_input]:border-line [&_input]:bg-surface max-lg:border-0 max-lg:bg-transparent max-lg:p-0 max-lg:shadow-none lg:[&_input]:bg-paper">
      <div className="mb-7"><p className="text-muted text-[10px] font-[650] tracking-[.13em]">{mode === "login" ? t("YOUR TRAINING JOURNAL") : t("JOIN LAURDO")}</p><h2 className="mt-3 text-[34px] leading-tight font-bold tracking-[-.045em] max-[380px]:text-[27px]">{mode === "login" ? t("Welcome back.") : t("Start your journey.")}</h2><p className="mt-3 text-sm leading-6 text-muted">{mode === "login" ? t("Sign in to your training journal.") : t("Create your account and start tracking your first session.")}</p></div>

      <form onSubmit={submit} className="mt-7 space-y-5">
        <fieldset disabled={loading} className="space-y-5">
          {mode === "register" && <Field label={t("Your name")} value={name} onChange={(event) => setName(event.target.value)} placeholder={t("What should we call you?")} autoComplete="name" maxLength={100} required />}
          <Field label={t("Email address")} type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" autoCapitalize="none" spellCheck={false} required />
          <div className="relative [&_input]:pr-12.5"><Field label={t("Password")} type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === "register" ? t("Create a strong password") : t("Enter your password")} autoComplete={mode === "register" ? "new-password" : "current-password"} required /><button className="absolute right-0.75 bottom-0.5 grid size-11 place-items-center text-muted" type="button" aria-label={showPassword ? t("Hide password") : t("Show password")} aria-pressed={showPassword} onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
          {mode === "register" && <><div className="flex flex-wrap gap-x-3.5 gap-y-2">{checks.map((check) => <span key={check.label} className={`flex items-center gap-1 text-[10px] ${check.valid ? "text-[#42a379]" : "text-muted"}`}><Check size={12} />{t(check.label)}</span>)}</div><Field label={t("Confirm password")} type={showPassword ? "text" : "password"} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder={t("Re-enter your password")} autoComplete="new-password" required /></>}
        </fieldset>
        <Feedback error={error} />
        <Button className="w-full" type="submit" disabled={loading}>{loading ? mode === "login" ? t("Signing in…") : t("Creating account…") : mode === "login" ? t("Sign in") : t("Create account")}</Button>
      </form>
      <p className="mt-6 text-center text-[13px] text-muted">{mode === "login" ? t("New to Laurdo?") : t("Already have an account?")} <button className="ml-1 min-h-11 rounded-sm font-semibold text-moss focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-moss" type="button" onClick={() => { onModeChange(mode === "login" ? "register" : "login"); setError(null); setPassword(""); setConfirmPassword(""); setShowPassword(false); }}>{mode === "login" ? t("Create an account") : t("Sign in")}</button></p>
      <div className="my-4 mb-6 flex items-center justify-center gap-2.5 text-[11px] text-muted"><KeyRound size={14} /><span>{t("Your journal. Your account.")}</span><Mail size={14} /></div>
    </div></section>
    </main>
    <Footer />
  </div>;
};
