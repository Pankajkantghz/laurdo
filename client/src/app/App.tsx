import { useVisitTracking } from "../lib/use-visit-tracking";
import { DateProvider, useToday } from "../lib/date-context";
import { Notifications } from "../components/common/Notifications";
import { NutritionPage } from "../features/progress/NutritionPage";
import { Footer } from "../components/common/Footer";
import { ProfilePage } from "../features/auth/ProfilePage";
import { ProfileButton } from "../features/auth/ProfileButton";
import { useSystemTheme } from "../lib/use-system-theme";
import { lazy, Suspense, useEffect, useState } from "react";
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
import { AuthPage } from "../features/auth/AuthPage";
import { LandingPage } from "../features/landing/LandingPage";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { ActivityPage } from "../features/activity/ActivityPage";
import { ProgressPage } from "../features/progress/ProgressPage";
import { WorkoutsPage } from "../features/workouts/WorkoutsPage";
import { ApiProvider, useApi } from "../lib/api-context";

const AdminPage = lazy(() => import("../features/admin/AdminPage"));

const navigation = [
  { id: "overview", label: "Home", icon: House },
  { id: "workouts", label: "Workouts", icon: Dumbbell },
  { id: "activity", label: "Activities", icon: ListChecks },
  { id: "progress", label: "Insights", icon: ChartNoAxesColumnIncreasing },
  { id: "nutrition", label: "Nutrition", icon: UtensilsCrossed },
] as const;

type PageId = (typeof navigation)[number]["id"] | "profile" | "runs";

const pagePaths: Record<PageId, string> = {
  overview: "/",
  workouts: "/workouts",
  activity: "/activities",
  progress: "/insights",
  nutrition: "/nutrition",
  profile: "/profile",
  runs: "/insights/runs",
};

const Shell = () => {
  const { user, sessionLoading } = useApi();
  useVisitTracking();
  useSystemTheme();
  useToday();
  const navigate = useNavigate();
  const location = useLocation();
  const { pathname } = location;
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  const [addLogRequested, setAddLogRequested] = useState(false);
  if (sessionLoading) return <p role="status" className="app-container">Loading…</p>;
  if (!user) {
    if (pathname === "/login" || pathname === "/register")
      return (
        <AuthPage
          mode={pathname === "/login" ? "login" : "register"}
          onModeChange={(mode) => navigate(`/${mode}`, { state: location.state })}
          onHome={() => navigate("/")}
          onAuthenticated={() => {
            const from: unknown = location.state?.from;
            navigate(typeof from === "string" && from.startsWith("/") && !from.startsWith("//") ? from : "/", { replace: true });
          }}
        />
      );
    if (pathname !== "/") return <Navigate to="/login" replace state={{ from: pathname + location.search + location.hash }} />;
    return <LandingPage onAuth={(mode) => navigate(`/${mode}`)} />;
  }

  const closeMobile = (id: PageId) => {
    navigate(pagePaths[id]);
  };
  const openLog = () => {
    setAddLogRequested(true);
    closeMobile("workouts");
  };

  return (
    <div className="app-shell min-h-screen bg-paper text-ink">
      <main className="min-w-0 flex-1">
        <header className="site-topbar">
          <div className="site-topbar-inner app-container">
            <NavLink className="nav-wordmark" to="/">
              laurdo
            </NavLink>
            <nav className="desktop-topnav" aria-label="Main navigation">
              {navigation.map(({ id, label }) => (
                <NavLink key={id} to={pagePaths[id]} end={id !== "progress" && id !== "workouts"}>
                  {label}
                </NavLink>
              ))}
            </nav>
            <div className="topbar-actions">
              <div className="topbar-profile">
                <ProfileButton onNavigate={() => closeMobile("profile")} />
              </div>
            </div>
          </div>
        </header>
        <div className="app-container app-page">
          <Routes>
            <Route
              path="/"
              element={<DashboardPage navigate={closeMobile} onLogActivity={openLog} />}
            />
            <Route
              path="/profile"
              element={<ProfilePage navigate={closeMobile} />}
            />
            <Route
              path="/workouts/:sport?/:view?"
              element={
                <WorkoutsPage
                  openLogRequest={addLogRequested}
                  onLogOpened={() => setAddLogRequested(false)}
                />
              }
            />
            <Route
              path="/admin"
              element={
                <Suspense fallback={<p role="status">Loading admin panel…</p>}>
                  <AdminPage />
                </Suspense>
              }
            />
            <Route path="/runs" element={<Navigate to="/insights/runs" replace />} />
            <Route path="/activities" element={<ActivityPage />} />
            <Route path="/insights" element={<ProgressPage />} />
            <Route path="/insights/:section" element={<ProgressPage />} />
            <Route path="/nutrition" element={<NutritionPage />} />
            <Route
              path="/activity"
              element={<Navigate to="/activities" replace />}
            />
            <Route
              path="/progress"
              element={<Navigate to="/insights" replace />}
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>
      <Footer />
      <nav className="mobile-bottom-nav lg:hidden" aria-label="Main navigation">
        {navigation.map(({ id, label, icon: Icon }) =>
          id === "activity" ? (
            <button
              key="add-log"
              type="button"
              className="mobile-nav-add"
              aria-label="Add activity log"
              onClick={openLog}
            >
              <span className="mobile-nav-add-icon">
                <Plus size={26} strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="mobile-nav-label">Log</span>
            </button>
          ) : (
            <NavLink
              key={id}
              to={pagePaths[id]}
              end={id !== "progress" && id !== "workouts"}
              aria-label={label}
              className={({ isActive }) =>
                isActive ? "mobile-nav-active" : ""
              }
            >
              <span className="mobile-nav-icon">
                <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <span className="mobile-nav-label">{label}</span>
            </NavLink>
          ),
        )}
      </nav>
    </div>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <DateProvider>
        <ApiProvider>
          <Shell />
          <Notifications />
        </ApiProvider>
      </DateProvider>
    </BrowserRouter>
  );
}
