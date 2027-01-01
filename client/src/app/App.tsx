import { pathOf, resolvePath, safeReturnPath } from "../lib/routes";
import { gpsActivities, gpsActivityTypes } from "../lib/activity-types";
import { LaurdoMark } from "../components/common/LaurdoMark";
import { LanguageProvider, useLanguage } from "../lib/language";
import { LanguageSelector } from "../components/common/LanguageSelector";
import { useVisitTracking } from "../lib/use-visit-tracking";
import { DateProvider, useToday } from "../lib/date-context";
import { Notifications } from "../components/common/Notifications";
import { NutritionPage } from "../features/nutrition/NutritionPage";
import { NutritionPlannerPage } from "../features/nutrition/NutritionPlannerPage";
import { NutritionInsightsPage } from "../features/nutrition/NutritionInsightsPage";
import { NutritionStatementPage } from "../features/nutrition/NutritionStatementPage";
import { WeightPage } from "../features/nutrition/WeightPage";
import { FoodDetailRouteProvider } from "../features/nutrition/FoodDetailRoute";
import { FoodSearchRouteProvider } from "../features/nutrition/SectionFoodSearch";
import { QuickRecipeRouteProvider } from "../features/nutrition/QuickRecipeRoute";
import { foodSearchBackground } from "../features/nutrition/food-routes";
import { Footer } from "../components/common/Footer";
import { ProfilePage } from "../features/auth/ProfilePage";
import { ProfileButton } from "../features/auth/ProfileButton";
import { lazy, Suspense, useEffect, useLayoutEffect } from "react";
import {
  BrowserRouter,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  ListChecks,
  ChartNoAxesColumnIncreasing,
  UtensilsCrossed,
  Dumbbell,
  House,
  Plus,
} from "lucide-react";
import { OnboardingPage } from "../features/auth/OnboardingPage";
import { AuthPage } from "../features/auth/AuthPage";
import { LandingPage } from "../features/landing/LandingPage";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { ActivityDetailRoute } from "../features/activity/ActivityDetailRoute";
import { ProgressPage } from "../features/insights/ProgressPage";
import { TrainingStatementPage } from "../features/insights/TrainingStatementPage";
import { ExerciseRoute } from "../features/workouts/ExerciseRoute";
import { WorkoutsPage } from "../features/workouts/WorkoutsPage";
import { ScheduledWorkoutPage } from "../features/workouts/ScheduledWorkoutPage";
import { ApiProvider, useApi } from "../lib/api-context";

const RunningHome = lazy(() => import("../features/run-tracker/RunningHome"));
const ManualActivityHome = lazy(() => import("../features/workouts/ManualActivityHome"));
const LogActivityPage = lazy(() => import("../features/workouts/LogActivityPage"));
const RunTrackerPage = lazy(() => import("../features/run-tracker/RunTrackerPage").then(m => ({ default: m.RunTrackerPage })));
const AdminPage = lazy(() => import("../features/admin/AdminPage"));
const MediaCreditsPage = lazy(() => import("../features/exercises/MediaCreditsPage"));

const navigation = [
  { id: "overview", label: "Home", icon: House },
  { id: "workouts", label: "Training", icon: Dumbbell },
  { id: "activity", label: "Log", icon: ListChecks },
  { id: "progress", label: "Insights", icon: ChartNoAxesColumnIncreasing },
  { id: "nutrition", label: "Nutrition", icon: UtensilsCrossed },
] as const;

type PageId = (typeof navigation)[number]["id"] | "profile" | "runs";

const pagePaths: Record<PageId, string> = {
  overview: "/",
  workouts: "/workouts",
  activity: "/workouts",
  progress: "/insights",
  nutrition: "/nutrition",
  profile: "/profile",
  runs: "/insights/runs",
};

const PageNotFound = () => (
  <section className="mx-auto grid max-w-md gap-4 py-16 text-center">
    <h1 className="text-2xl font-bold">Page not found</h1>
    <p className="text-sm text-muted">Check the link or return to your dashboard.</p>
    <NavLink to="/" replace className="bg-action px-5 py-3 font-semibold text-on-bright">Go to Home</NavLink>
  </section>
);

const Shell = () => {
  const { user, offlineRunOwner, sessionLoading } = useApi();
  const { t } = useLanguage();
  useVisitTracking();
  useToday();
  const navigate = useNavigate();
  const location = useLocation();
  const { pathname } = location;
  const foodDetailRoute = /^\/nutrition\/food\/[^/]+\/?$/.test(pathname);
  const foodBackground = foodDetailRoute ? (location.state as { foodBackground?: typeof location } | null)?.foodBackground : undefined;
  const recipeBackground = /^\/nutrition\/quick-recipes\/[^/]+\/?$/.test(pathname) ? (location.state as { recipeBackground?: typeof location } | null)?.recipeBackground : undefined;
  const searchLocation = pathname === "/nutrition/foods" ? location :
    foodBackground?.pathname === "/nutrition/foods" ? foodBackground : recipeBackground?.pathname === "/nutrition/foods" ? recipeBackground : undefined;
  const searchBackground = foodSearchBackground(searchLocation);
  const nutritionDashboard = pathname === "/nutrition" || /^\/nutrition\/planner(?:\/custom)?$/.test(pathname) || /^\/insights\/nutrition(?:\/|$)/.test(pathname);
  const nutritionRoute = /^\/(?:nutrition|insights\/nutrition)(?:\/|$)/i.test(pathname);
  useLayoutEffect(() => {
    const root = document.documentElement;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const preference = window.matchMedia("(prefers-color-scheme: light)");
    const update = () => {
      root.dataset.theme = preference.matches ? "light" : "dark";
      if (meta) meta.content = getComputedStyle(root).getPropertyValue("--canvas").trim();
    };
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  useLayoutEffect(() => {
    if (nutritionRoute) return;
    const root = document.documentElement;
    root.classList.add("scientific-portal-theme");
    return () => root.classList.remove("scientific-portal-theme");
  }, [nutritionRoute]);
  useLayoutEffect(() => {
    if (pathname !== "/" && !nutritionDashboard && !/^\/(?:workouts|log|insights)(?:\/|$)/.test(pathname)) return;
    const root = document.documentElement;
    root.classList.add("home-theme");
    if (nutritionDashboard) root.classList.add("nutrition-dashboard-theme");
    return () => root.classList.remove("home-theme", "nutrition-dashboard-theme");
  }, [pathname, nutritionDashboard]);
  const routeState = location.state as { fromLog?: boolean; logChooser?: boolean } | null;
  const workoutSessionRoute = /^\/workouts\/session\/[^/]+\/?$/.test(pathname);
  const trackedActivity = gpsActivityTypes.find(activity => gpsActivities[activity].tracker === pathname);
  const gpsHome = gpsActivityTypes.some(activity => gpsActivities[activity].home === pathname);
  const isHome = pathname === "/";
  const hideWorkoutAppNav = /^\/log(?:\/|$)/.test(pathname) || workoutSessionRoute || gpsHome || Boolean(trackedActivity) || /^\/nutrition\/planner(?:\/custom)?$/.test(pathname) || pathname.startsWith("/nutrition/weight") || (pathname.startsWith("/workouts") && Boolean(routeState?.fromLog || routeState?.logChooser));
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  const target = resolvePath(pathname);
  if (target && target !== pathname) {
    return <Navigate replace to={{ pathname: target, search: location.search, hash: location.hash }} state={location.state} />;
  }
  const trackerOwner = user?.id ?? offlineRunOwner;
  if (trackedActivity && trackerOwner) {
    return <Suspense fallback={<p role="status">Loading tracker…</p>}>
      <RunTrackerPage key={`${trackerOwner}:${trackedActivity}`} ownerId={trackerOwner} activity={trackedActivity} />
    </Suspense>;
  }
  if (sessionLoading) return <p role="status" className="mx-auto w-full max-w-7xl px-6 max-md:px-4 max-[359px]:px-3">Loading…</p>;
  if (!user) {
    if (pathname === "/login" || pathname === "/register")
      return (
        <div className="scientific-app"><AuthPage
          mode={pathname === "/login" ? "login" : "register"}
          onModeChange={(mode) => navigate(`/${mode}`, { replace: true, state: location.state })}
          onHome={() => navigate("/")}
          onAuthenticated={(newAccount) => {
            if (newAccount) { navigate("/welcome", { replace: true }); return; }
            const from: unknown = location.state?.from;
            navigate(safeReturnPath(from, "/"), { replace: true });
          }}
        /></div>
      );
    if (pathname !== "/") return <Navigate to="/login" replace state={{ from: pathname + location.search + location.hash }} />;
    return <div className="scientific-app"><LandingPage onAuth={(mode) => navigate(`/${mode}`)} /></div>;
  }

  if (pathname === "/login" || pathname === "/register") return <Navigate replace to={safeReturnPath(location.state?.from, "/")} />;
  if (pathname === "/welcome") return <OnboardingPage />;
  if (!user.onboardingPreferences?.completed) return <Navigate to="/welcome" replace />;

  const closeMobile = (id: PageId) => {
    navigate(pagePaths[id]);
  };
  const openLog = () => {
    navigate("/log", { state: { returnTo: pathOf(location) } });
  };

  return (
    <div className={`flex min-h-dvh flex-col bg-paper text-ink ${!nutritionRoute || nutritionDashboard ? "scientific-app" : ""} ${hideWorkoutAppNav ? "pb-0" : isHome ? "pb-[calc(88px+env(safe-area-inset-bottom))] lg:pb-0" : "pb-[calc(88px+env(safe-area-inset-bottom))] lg:pb-20"}`}>
      <main className="min-w-0 flex-1">
        {!hideWorkoutAppNav && isHome && <header className="sticky top-0 z-30 border-b border-line bg-surface">
          <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-3 px-7 xl:max-[1399px]:max-w-300 xl:max-[1399px]:px-6 max-[1279px]:px-5 max-lg:h-14.5 max-lg:px-6 max-md:px-4 max-[359px]:px-3 lg:grid lg:grid-cols-[1fr_auto_1fr]">
            <NavLink className="inline-flex shrink-0 items-center gap-2 text-[28px] font-[850] leading-none tracking-[-.07em] text-accent no-underline max-[800px]:text-[26px] max-[480px]:text-[22px]" to="/">
              <LaurdoMark className="size-9 max-[800px]:size-8 max-[480px]:size-6" /> laurdo
            </NavLink>
            <nav className="hidden items-center gap-1 rounded-full bg-canvas p-1 lg:flex" aria-label={t("Main navigation")}>
              {navigation.map(({ id, label }) => id === "activity" ? (
                <button key={id} type="button" onClick={openLog} className="inline-flex min-h-10 items-center justify-center rounded-full px-4 text-sm font-medium text-muted hover:text-ink">{t(label)}</button>
              ) : (
                <NavLink
                  key={id}
                  to={pagePaths[id]}
                  end={id === "overview"}
                  className="inline-flex min-h-10 items-center justify-center rounded-full px-4 text-sm font-medium text-muted no-underline transition-colors hover:text-ink aria-[current=page]:bg-action aria-[current=page]:text-on-bright"
                >
                  {t(label)}
                </NavLink>
              ))}
            </nav>
            <div className="ml-auto flex items-center justify-self-end gap-2.5 max-lg:gap-2 max-[360px]:gap-1"><span className="hidden lg:contents"><LanguageSelector /></span><span className={pathname === "/" ? "hidden md:contents lg:hidden" : "contents lg:hidden"}><LanguageSelector compact /></span>
              <div className="flex items-center gap-1.25 text-muted">
                <ProfileButton className="size-8.5 text-xs" onNavigate={() => closeMobile("profile")} />
              </div>
            </div>
          </div>
        </header>}
        <div className={`app-page mx-auto w-full min-w-0 max-w-7xl px-7 pt-7 pb-8 *:min-w-0 *:max-w-full xl:max-[1399px]:max-w-300 xl:max-[1399px]:px-6 xl:max-[1399px]:pt-6 max-[1279px]:px-5 max-lg:px-6 max-lg:pt-6 max-md:px-4 max-md:pt-5 max-md:pb-6 max-[359px]:px-3 ${nutritionDashboard ? "max-md:!pt-1" : ""} ${workoutSessionRoute ? "!max-w-none !p-0" : ""}`}>
          {pathname === "/nutrition" && <header className="mx-auto mb-4 w-full max-w-[760px]"><h1 className="text-2xl font-bold tracking-tight">{t("Nutrition")}</h1></header>}
          {target === null ? <PageNotFound /> : <Routes location={searchBackground ?? foodBackground ?? recipeBackground ?? location}>
            <Route
              path="/"
              element={<DashboardPage navigate={closeMobile} onLogActivity={openLog} />}
            />
            <Route
              path="/profile/:tab?"
              element={<ProfilePage navigate={closeMobile} />}
            />
            <Route
              path="/workouts/session/:id"
              element={<ScheduledWorkoutPage />}
            />
            <Route path="/log/:activity?" element={<WorkoutsPage key="log" />} />
            <Route path="/log/session/new" element={<Suspense fallback={<p role="status">Loading activity…</p>}><LogActivityPage /></Suspense>} />
            {(["YOGA", "OTHER"] as const).map(activity => <Route key={activity} path={`/log/${activity.toLowerCase()}`}
              element={<Suspense fallback={<p role="status">Loading activity…</p>}><ManualActivityHome activity={activity} /></Suspense>} />)}
            <Route
              path="/workouts/:sport?/:view?"
              element={<WorkoutsPage />}
            />
            <Route
              path="/admin"
              element={
                <Suspense fallback={<p role="status">Loading admin panel…</p>}>
                  <AdminPage />
                </Suspense>
              }
            />
            {gpsActivityTypes.map(activity => <Route key={activity} path={gpsActivities[activity].home}
              element={<Suspense fallback={<p role="status">Loading activity…</p>}><RunningHome key={activity} activity={activity} /></Suspense>} />)}
            <Route path="/activities/:kind/:id" element={<ActivityDetailRoute />} />
            <Route path="/insights" element={<ProgressPage />} />
            <Route path="/insights/steps" element={<Navigate to="/insights/walk" replace />} />
            <Route path="/insights/gym/statement" element={<TrainingStatementPage />} />
            <Route path="/insights/nutrition/statement" element={<NutritionStatementPage />} />
            <Route path="/insights/nutrition/:view?" element={<NutritionInsightsPage />} />
            <Route path="/insights/:section" element={<ProgressPage />} />
            <Route path="/nutrition" element={<NutritionPage />} />
            <Route path="/nutrition/foods" element={<NutritionPage />} />
            <Route path="/nutrition/food/:id" element={<NutritionPage />} />
            <Route path="/nutrition/quick-recipes/:id" element={<NutritionPage />} />
            <Route path="/nutrition/planner" element={<NutritionPlannerPage />} />
            <Route path="/nutrition/planner/custom" element={<NutritionPlannerPage custom />} />
            <Route path="/nutrition/weight" element={<WeightPage mode="history" />} />
            <Route path="/nutrition/weight/add" element={<WeightPage mode="add" />} />
            <Route path="/media-credits" element={<Suspense fallback={<p role="status">Loading media credits…</p>}><MediaCreditsPage /></Suspense>} />
            <Route path="*" element={<PageNotFound />} />
          </Routes>}
          {target && !nutritionRoute && new URLSearchParams(location.search).has("exercise") && <ExerciseRoute />}
        </div>
      </main>
      {!hideWorkoutAppNav && <Footer />}
      {!hideWorkoutAppNav && <nav className={`section-navigation fixed inset-x-0 bottom-0 z-40 grid h-[calc(78px+env(safe-area-inset-bottom))] grid-cols-5 items-center border-0 bg-surface px-1 pt-0 pb-[env(safe-area-inset-bottom)] shadow-none ${isHome ? "lg:hidden" : "lg:flex lg:h-16 lg:justify-center lg:gap-5"}`} aria-label={t("Main navigation")}>
        {navigation.map(({ id, label, icon: Icon }) =>
          id === "activity" ? (
            <button
              key="add-log"
              type="button"
              className="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[14px] px-0.5 py-0.5 text-ink active:opacity-80"
              aria-label={t("Add activity log")}
              onClick={openLog}
            >
              <span className="grid size-9 place-items-center rounded-full bg-action text-on-bright">
                <Plus size={22} strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="text-[10px] leading-[1.4] font-medium">{t("Log")}</span>
            </button>
          ) : (
            <NavLink
              key={id}
              to={pagePaths[id]}
              end={id === "overview"}
              aria-label={t(label)}
              className={({ isActive }) =>
                `group flex min-h-14 touch-manipulation flex-col items-center justify-center gap-0.5 rounded-[14px] px-0.5 py-0.5 text-[12px] no-underline active:bg-soft max-md:min-w-0 ${isActive ? "text-accent" : "text-muted"}`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="grid h-7 w-11 max-w-full place-items-center rounded-full transition-colors duration-150 group-aria-[current=page]:bg-accent-soft">
                    <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <span className={`text-[10px] leading-[1.4] ${isActive ? "font-semibold" : "font-medium"}`}>{t(label)}</span>
                </>
              )}
            </NavLink>
          ),
        )}
      </nav>}
    </div>
  );
};

export default function App() {
  return (
    <LanguageProvider><BrowserRouter>
      <DateProvider>
        <ApiProvider>
          <QuickRecipeRouteProvider><FoodDetailRouteProvider><FoodSearchRouteProvider><Shell /></FoodSearchRouteProvider></FoodDetailRouteProvider></QuickRecipeRouteProvider>
          <Notifications />
        </ApiProvider>
      </DateProvider>
    </BrowserRouter></LanguageProvider>
  );
}
