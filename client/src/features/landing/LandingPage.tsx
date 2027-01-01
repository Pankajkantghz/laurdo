import { LaurdoMark } from "../../components/common/LaurdoMark";
import { LanguageSelector } from "../../components/common/LanguageSelector";
import {
  ChartNoAxesColumnIncreasing,
  Dumbbell,
  Footprints,
  ListChecks,
  UtensilsCrossed,
} from "lucide-react";
import { Footer } from "../../components/common/Footer";
import { useLanguage } from "../../lib/language";
import { ArrowRight, CalendarDays, Flame } from "lucide-react";

const features = [
  {
    icon: Dumbbell,
    number: "01",
    title: "Train with purpose",
    description:
      "Plan your workouts, log your sets, and keep a record of the work you put in.",
  },
  {
    icon: Footprints,
    number: "02",
    title: "Make movement count",
    description:
      "Track runs, daily steps, and activities alongside your training.",
  },
  {
    icon: UtensilsCrossed,
    number: "03",
    title: "Fuel your progress",
    description:
      "Log meals and keep an eye on your calories and nutrition goals.",
  },
  {
    icon: ChartNoAxesColumnIncreasing,
    number: "04",
    title: "See the bigger picture",
    description:
      "Explore your progress and build consistency, one day at a time.",
  },
];

function JournalPreview() {
  const { t } = useLanguage();
  const days = [35, 66, 43, 82, 52, 100, 70];
  return <figure className="min-w-0 bg-surface p-4 sm:p-6 lg:p-7">
    <figcaption className="flex items-center justify-between gap-2 border-b border-line pb-3">
      <span className="inline-flex items-center gap-2 text-xs font-semibold text-muted"><CalendarDays size={16} className="text-accent" />{t("Training journal")}</span>
      <span className="bg-accent-soft px-2 py-1 text-[10px] font-semibold text-accent">{t("Example data")}</span>
    </figcaption>
    <div className="mt-4 flex items-start justify-between gap-3">
      <div><p className="text-xs text-muted">{t("Weekly activity")}</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{t("Your progress")}</h2></div>
      <span className="grid size-10 shrink-0 place-items-center bg-accent-soft text-accent"><ChartNoAxesColumnIncreasing size={21} /></span>
    </div>
    <div className="mt-4 grid grid-cols-3 gap-1.5">
      {[[t("Workouts"), "4"], [t("Active days"), "3"], [t("Time"), "2h 15m"]].map(([label, value]) =>
        <div key={label} className="min-w-0 bg-canvas p-2.5 sm:p-3">
          <p className="text-[11px] text-muted">{label}</p><strong className="mt-1 block text-base font-bold tabular-nums sm:text-xl">{value}</strong>
        </div>)}
    </div>
    <div className="mt-4">
      <div className="relative grid h-24 grid-cols-7 items-end gap-2 border-b border-line sm:h-32" aria-hidden="true">
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
          {[0, 1, 2].map(i => <span key={i} className="border-t border-line" />)}
        </div>
        {days.map((height, i) => <span key={i} className={`relative mx-auto w-full max-w-9 ${i === 5 ? "bg-accent" : "bg-action"}`} style={{ height: `${height}%` }} />)}
      </div>
      <div className="mt-2 grid grid-cols-7 gap-2 text-center text-[10px] text-muted" aria-hidden="true">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(day => <span key={day}>{t(day)}</span>)}
      </div>
    </div>
    <div className="mt-4 flex items-center gap-2 border-t border-line pt-3 text-xs text-muted">
      <Flame size={16} className="text-accent" />{t("3 active days this week")}
    </div>
  </figure>;
}

export function LandingPage({
  onAuth,
}: {
  onAuth: (mode: "login" | "register") => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="bg-canvas text-ink">
      <header className="border-b border-line bg-canvas">
        <div className="mx-auto flex min-h-16 w-[min(1120px,calc(100%_-_48px))] items-center justify-between gap-3 max-[800px]:w-full max-[800px]:px-4 max-[360px]:gap-1 max-[360px]:px-3">
          <a href="#top" className="inline-flex shrink-0 items-center gap-2 text-[27px] font-extrabold leading-none tracking-[-.07em] text-accent no-underline focus-visible:outline-2 focus-visible:outline-accent max-[480px]:gap-1.5 max-[480px]:text-[22px]">
            <LaurdoMark className="size-9 max-[480px]:size-7" /> <span>laurdo</span>
          </a>
          <nav className="flex items-center gap-7 max-[900px]:hidden" aria-label={t("Landing page navigation")}>
            <a className="text-sm font-semibold text-muted hover:text-ink" href="#features">{t("What you can do")}</a>
            <a className="text-sm font-semibold text-muted hover:text-ink" href="#how-it-works">{t("How it works")}</a>
          </nav>
          <div className="flex min-w-0 items-center gap-2 sm:gap-3 max-[480px]:gap-1">
            <div className="max-[480px]:hidden"><LanguageSelector /></div>
            <div className="hidden max-[480px]:block"><LanguageSelector iconOnly /></div>
            <button type="button" className="min-h-11 whitespace-nowrap px-3 text-sm font-semibold text-muted hover:text-ink max-[480px]:px-2 max-[480px]:text-xs"
              onClick={() => onAuth("login")}>{t("Sign in")}</button>
            <button type="button" className="min-h-11 whitespace-nowrap bg-action px-4 text-sm font-bold text-on-bright hover:bg-action-hover max-[480px]:px-2.5 max-[480px]:text-xs"
              onClick={() => onAuth("register")}>{t("Create account")}</button>
          </div>
        </div>
      </header>
      <main id="top">
        <section className="mx-auto grid w-[min(1120px,calc(100%_-_48px))] grid-cols-[1.08fr_.92fr] items-center gap-12 py-20 lg:gap-20 lg:py-24 max-[800px]:w-full max-[800px]:grid-cols-1 max-[800px]:gap-7 max-[800px]:px-4 max-[800px]:py-8 max-[800px]:pb-10">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[.12em] text-accent">
              <span className="size-2 bg-accent" />{t("YOUR PERSONAL TRAINING JOURNAL")}
            </p>
            <h1 className="mt-4 text-[clamp(42px,5.7vw,76px)] font-[750] leading-[1.05] tracking-[-.055em] max-[800px]:max-w-xl max-[480px]:text-[clamp(36px,10vw,48px)]">
              {t("Progress is built")}{" "}<span className="text-accent">{t("one day at a time.")}</span>
            </h1>
            <p className="mt-4 max-w-[460px] text-base leading-relaxed text-muted max-[480px]:text-sm">
              {t("Workouts, movement, and nutrition all in one place. Laurdo helps you see the effort you put in and keep moving toward your goals.")}
            </p>
            <div className="mt-6 grid max-w-[440px] grid-cols-2 gap-2 max-[350px]:grid-cols-1">
              <button type="button" className="inline-flex min-h-12 items-center justify-center gap-2 bg-action px-3 text-sm font-bold text-on-bright hover:bg-action-hover"
                onClick={() => onAuth("register")}>{t("Create account")}<ArrowRight size={17} aria-hidden="true" /></button>
              <a href="#how-it-works" className="inline-flex min-h-12 items-center justify-center gap-2 border border-line bg-surface px-3 text-center text-sm font-semibold hover:bg-soft">
                {t("See how it works")}
              </a>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
              {[{ icon: Dumbbell, label: "Training" }, { icon: Footprints, label: "Movement" }, { icon: UtensilsCrossed, label: "Nutrition" }].map(({ icon: Icon, label }) =>
                <span key={label} className="inline-flex items-center gap-1.5"><Icon size={16} className="text-accent" />{t(label)}</span>)}
            </div>
          </div>
          <div className="min-w-0 max-[800px]:mx-auto max-[800px]:w-full max-[800px]:max-w-xl"><JournalPreview /></div>
        </section>
        <section
          className="bg-surface py-26.25 max-[800px]:py-18.75"
          id="features"
        >
          <div className="mx-auto w-[min(1120px,calc(100%_-_64px))] max-[800px]:w-[min(calc(100%_-_40px),620px)]">
            <div className="flex items-end justify-between gap-10 max-[480px]:flex-col max-[480px]:items-start">
              <div>
                <p className="text-[11px] font-extrabold tracking-[.14em] text-accent">
                  A LITTLE MORE CLARITY, EVERY DAY
                </p>
                <h2 className="mt-4 text-[clamp(36px,4vw,52px)] font-[750] leading-[1.06] tracking-[-.055em]">
                  Everything you need
                  <br />
                  <em className="not-italic text-accent">
                    to keep going.
                  </em>
                </h2>
              </div>
              <p className="max-w-77.5 text-[15px] leading-[1.7] text-subtle">
                Good routines are made of small choices. Bring them together and
                see what they add up to.
              </p>
            </div>
            <div className="mt-12.5 grid grid-cols-4 gap-3.5 max-[800px]:grid-cols-2 max-[480px]:grid-cols-1">
              {features.map(({ icon: Icon, number, title, description }) => (
                <article
                  className="border border-line bg-canvas p-5.75 text-ink"
                  key={number}
                >
                  <div className="flex items-start justify-between text-[10px] font-bold">
                    <span className="grid size-11 place-items-center border border-line text-accent">
                      <Icon size={21} />
                    </span>
                    <span className="font-normal tracking-widest text-muted">{number} / 04</span>
                  </div>
                  <h3 className="mt-8.75 text-base font-[750] max-[480px]:mt-5.5">
                    {title}
                  </h3>
                  <p className="mt-2.5 text-[13px] leading-[1.7] text-muted">
                    {description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section
          className="mx-auto grid w-[min(1120px,calc(100%_-_64px))] grid-cols-2 gap-25 py-27.5 max-[800px]:w-[min(calc(100%_-_40px),620px)] max-[800px]:grid-cols-1 max-[800px]:gap-8.75 max-[800px]:py-18.75"
          id="how-it-works"
        >
          <div>
            <p className="text-[11px] font-extrabold tracking-[.14em] text-accent">
              HOW IT WORKS
            </p>
            <h2 className="mt-4 text-[clamp(36px,4vw,52px)] font-[750] leading-[1.06] tracking-[-.055em]">
              Start where you are.
              <br />
              <em className="not-italic text-accent">
                Build from there.
              </em>
            </h2>
            <p className="mt-5 max-w-77.5 text-[15px] leading-[1.7] text-subtle">
              A simple way to make your daily effort visible.
            </p>
          </div>
          <div>
            {[
              {
                title: "Create your account",
                text: "Set up your journal and make it yours.",
              },
              {
                title: "Log your day",
                text: "Record a workout, run, activity, or meal as you go.",
              },
              {
                title: "Follow your progress",
                text: "Visit your insights to reflect on your activity and keep building your routine.",
              },
            ].map((step, index) => (
              <div
                className="flex gap-5.5 border-b border-line py-5.5 first:border-t"
                key={step.title}
              >
                <span className="text-xs font-extrabold text-accent">
                  0{index + 1}
                </span>
                <div className="flex-1">
                  <h3 className="text-base font-[750]">{step.title}</h3>
                  <p className="mt-1.25 text-[13px] leading-[1.7] text-subtle">
                    {step.text}
                  </p>
                </div>
                <ListChecks
                  className="text-subtle"
                  size={20}
                  aria-hidden="true"
                />
              </div>
            ))}
          </div>
        </section>
        <section className="bg-accent-soft py-18.75 max-[480px]:py-15">
          <div className="mx-auto flex w-[min(1120px,calc(100%_-_64px))] items-center justify-between gap-7.5 max-[800px]:w-[min(calc(100%_-_40px),620px)] max-[480px]:flex-col max-[480px]:items-start">
            <div>
              <p className="text-[11px] font-extrabold tracking-[.14em] text-accent">
                YOUR NEXT CHAPTER STARTS HERE
              </p>
              <h2 className="mt-4 text-[clamp(36px,4vw,52px)] font-[750] leading-[1.06] tracking-[-.055em]">
                Ready to see what
                <br />
                <em className="not-italic text-accent">
                  you can build?
                </em>
              </h2>
              <p className="mt-4.5 text-[15px] text-subtle">
                Show up for yourself. We’ll help you keep track.
              </p>
            </div>
            <button
              className="inline-flex items-center justify-center gap-5 bg-action px-5.5 py-4.25 text-sm font-bold text-on-bright hover:brightness-[.92] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[3px]"
              onClick={() => onAuth("register")}
            >
              Create account
            </button>
          </div>
        </section>
      </main>
      <Footer className="max-md:!block" />
    </div>
  );
}
