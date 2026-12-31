import { LaurdoMark } from "../../components/common/LaurdoMark";
import { LanguageSelector } from "../../components/common/LanguageSelector";
import {
  ChartNoAxesColumnIncreasing,
  Check,
  Dumbbell,
  Footprints,
  ListChecks,
  UtensilsCrossed,
} from "lucide-react";
import { Footer } from "../../components/common/Footer";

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

export function LandingPage({
  onAuth,
}: {
  onAuth: (mode: "login" | "register") => void;
}) {
  return (
    <div className="bg-canvas text-ink ">
      <header className="bg-canvas">
        <div className="mx-auto grid min-h-19 w-[min(1120px,calc(100%_-_64px))] grid-cols-[1fr_auto_1fr] items-center gap-8 max-[800px]:flex max-[800px]:min-h-17 max-[800px]:w-full max-[800px]:gap-2 max-[800px]:px-4 max-[359px]:px-3">
          <a
            className="inline-flex shrink-0 items-center gap-2 text-[28px] font-[850] leading-none tracking-[-.07em] text-accent no-underline focus-visible:rounded-[7px] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[3px] max-[800px]:text-[26px] max-[480px]:text-[22px]"
            href="#top"
          >
            <LaurdoMark className="size-9 max-[800px]:size-8 max-[480px]:size-7" /> <span>laurdo</span>
          </a>
          <nav
            className="flex items-center justify-center gap-8 max-[800px]:hidden"
            aria-label="Landing page navigation"
          >
            <a
              className="text-[13px] font-semibold text-subtle no-underline hover:text-ink focus-visible:rounded-[7px] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[3px]"
              href="#features"
            >
              What you can do
            </a>
            <a
              className="text-[13px] font-semibold text-subtle no-underline hover:text-ink focus-visible:rounded-[7px] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[3px]"
              href="#how-it-works"
            >
              How it works
            </a>
          </nav>
          <div className="ml-auto flex min-w-0 items-center justify-end gap-3 max-[800px]:gap-1 max-[480px]:gap-1">
            <div className="max-[480px]:hidden"><LanguageSelector /></div>
            <div className="hidden max-[480px]:block"><LanguageSelector compact /></div>
            <button
              className="min-h-11 whitespace-nowrap rounded-[7px] border-0 bg-transparent px-3 text-[13px] font-semibold text-subtle hover:text-ink focus-visible:rounded-[7px] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[3px] max-[480px]:px-2 max-[480px]:text-[11px]"
              onClick={() => onAuth("login")}
            >
              Sign in
            </button>
            <button
              className="inline-flex min-h-11 items-center justify-center gap-2.5 whitespace-nowrap rounded-none bg-action px-4.5 py-3 text-[13px] font-bold text-on-bright hover:brightness-[.92] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[3px] max-[480px]:px-2 max-[480px]:text-[11px]"
              onClick={() => onAuth("register")}
            >
              Create account
            </button>
          </div>
        </div>
      </header>
      <main id="top">
        <section className="mx-auto grid w-[min(1120px,calc(100%_-_64px))] grid-cols-[1.1fr_.9fr] items-center gap-22.5 py-25 pb-27.5 max-[800px]:w-[min(calc(100%_-_40px),620px)] max-[800px]:grid-cols-1 max-[800px]:gap-11.25 max-[800px]:py-16.25">
          <div>
            <p className="text-[11px] font-extrabold tracking-[.14em] text-accent">
              <span className="mr-2 inline-block h-2 w-2 rounded-full bg-accent" />
              YOUR PERSONAL TRAINING JOURNAL
            </p>
            <h1 className="my-5.5 text-[clamp(48px,5.7vw,76px)] font-[750] leading-[1.06] tracking-[-.055em] max-[800px]:max-w-150">
              Progress is built{" "}
              <em className="not-italic text-accent">
                one day at a time.
              </em>
            </h1>
            <p className="max-w-117.5 text-base leading-[1.75] text-subtle">
              Workouts, movement, and nutrition all in one place. Laurdo helps
              you see the effort you put in and keep moving toward your goals.
            </p>
            <div className="mt-8 flex items-center gap-7 max-[480px]:flex-col max-[480px]:items-start max-[480px]:gap-5">
              <button
                className="inline-flex items-center justify-center gap-5 rounded-full bg-action px-5.5 py-4.25 text-sm font-bold text-on-bright hover:brightness-[.92] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[3px]"
                onClick={() => onAuth("register")}
              >
                Create account
              </button>
              <a
                className="inline-flex items-center gap-2 text-[13px] font-bold text-ink no-underline"
                href="#how-it-works"
              >
                See how it works
              </a>
            </div>
            <p className="mt-7 flex items-center gap-2 text-xs text-subtle">
              <Check className="text-accent" size={15} /> Your journey,
              at your own pace.
            </p>
          </div>
          <div
            className="rounded-panel bg-surface p-7 shadow-[0_25px_70px_#0000000d] max-[800px]:w-full max-[800px]:max-w-125"
            aria-label="Illustration of a training journal"
          >
            <div className="flex justify-between text-[10px] font-bold tracking-[.1em] text-subtle">
              <span>YOUR JOURNAL</span>
              <span>LAURDO / 01</span>
            </div>
            <div className="mt-11.25 flex items-start justify-between">
              <div>
                <p className="text-[10px] font-bold tracking-[.12em] text-subtle">
                  THE BIG PICTURE
                </p>
                <h2 className="mt-3 text-[38px] font-[750] leading-[1.06] tracking-[-.055em]">
                  Every effort
                  <br />
                  <em className="not-italic text-accent">adds up.</em>
                </h2>
              </div>
              <span className="grid h-11 w-11 place-items-center bg-accent-soft text-accent">
                <ChartNoAxesColumnIncreasing size={23} />
              </span>
            </div>
            <div
              className="mt-8.75 flex h-35 items-end gap-3 border-b border-line"
              aria-hidden="true"
            >
              {[
                "h-[40%]",
                "h-[62%]",
                "h-[47%]",
                "h-[78%]",
                "h-[60%]",
                "h-[92%] bg-accent",
                "h-[70%]",
              ].map((height, i) => (
                <i
                  key={i}
                  className={`flex-1 rounded-t-[5px] bg-accent-soft ${height}`}
                />
              ))}
            </div>
            <div
              className="flex justify-between px-2 py-3 text-[10px] font-bold tracking-[.1em] text-subtle"
              aria-hidden="true"
            >
              <span>M</span>
              <span>T</span>
              <span>W</span>
              <span>T</span>
              <span>F</span>
              <span>S</span>
              <span>S</span>
            </div>
            <div className="mt-3.75 flex justify-between gap-2 border-t border-line pt-5.5 max-[480px]:text-[10px]">
              <span className="flex items-center gap-1.75 text-[11px] font-semibold text-subtle">
                <Dumbbell className="text-accent" size={18} /> Training
              </span>
              <span className="flex items-center gap-1.75 text-[11px] font-semibold text-subtle">
                <Footprints className="text-accent" size={18} />{" "}
                Movement
              </span>
              <span className="flex items-center gap-1.75 text-[11px] font-semibold text-subtle">
                <UtensilsCrossed className="text-accent" size={18} />{" "}
                Nutrition
              </span>
            </div>
          </div>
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
              className="inline-flex items-center justify-center gap-5 rounded-full bg-action px-5.5 py-4.25 text-sm font-bold text-on-bright hover:brightness-[.92] focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[3px]"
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
