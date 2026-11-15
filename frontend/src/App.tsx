import { Suspense, lazy, useEffect } from "react";
import { AppProvider, go, useApp, useRoute, type Route } from "./state";
import { FeedbackProvider } from "./components/Feedback";
import { FlameTrail } from "./components/FlameTrail";
import Landing from "./pages/Landing";
import Overview from "./pages/Overview";
import MapPage from "./pages/MapPage";
import SignIn from "./pages/SignIn";
import { NotFound, Privacy, Terms } from "./pages/Static";
import type { OpsSection } from "./pages/Ops";
import "./ds.css";
import "./ds-compat.css";

// Pages with heavy charts load on demand, so the first screen downloads less.
const Explorer = lazy(() => import("./pages/Explorer"));
const Calendar = lazy(() => import("./pages/Calendar"));
const Forecast = lazy(() => import("./pages/Forecast"));
const Analysis = lazy(() => import("./pages/Analysis"));
const Kit = lazy(() => import("./pages/Kit"));
const RegisterKit = lazy(() => import("./pages/RegisterKit"));
const Alerts = lazy(() => import("./pages/Account").then((m) => ({ default: m.Alerts })));
const Settings = lazy(() => import("./pages/Settings"));
const Ops = lazy(() => import("./pages/Ops"));
const OpsAccess = lazy(() => import("./pages/OpsAccess"));
const Admin = lazy(() => import("./pages/Admin"));
const About = lazy(() => import("./pages/About"));

/** Pages that need a signed-in account; others are open to guests. */
const PROTECTED: Route[] = ["kit-register", "alerts", "admin", "ops", "ops-fires", "ops-risk", "ops-incidents", "ops-alerts", "ops-reports"];

function Trail() {
  const { prefs } = useApp();
  return prefs.reduceMotion ? null : <FlameTrail />;
}

function Pages() {
  const route = useRoute();
  const { theme, prefs, session, authReady } = useApp();
  useEffect(() => {
    // The classic dashboard keeps its own theme switch; the rest follows the app theme.
    if (route !== "explorer") document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0B0B0C" : "#F7F7F5");
  }, [route, theme]);
  useEffect(() => {
    if (!authReady) return;
    if (PROTECTED.includes(route) && !session?.uid) go("signin", route);
    if (route === "account") go("settings");
  }, [route, authReady, session?.uid]);

  if (route === "explorer") return <Suspense fallback={null}><div className="explorer"><Explorer /></div></Suspense>;
  const page = (() => {
    switch (route) {
      case "landing": return <Landing />;
      case "signin": return <SignIn mode="signin" />;
      case "signup": return <SignIn mode="signup" />;
      case "overview": return <Overview />;
      case "map": return <MapPage />;
      case "calendar": return <Calendar />;
      case "forecast": return <Forecast />;
      case "analysis": return <Analysis />;
      case "kit": return <Kit />;
      case "kit-register": return <RegisterKit />;
      case "alerts": return <Alerts />;
      case "account":
      case "settings": return <Settings />;
      case "ops-access": return <OpsAccess />;
      case "admin": return <Admin />;
      case "about": return <About />;
      case "privacy": return <Privacy />;
      case "terms": return <Terms />;
      case "notfound": return <NotFound />;
      default: return route.startsWith("ops") ? <Ops key={route} section={route as OpsSection} /> : <NotFound />;
    }
  })();
  return (
    <div className="ds" data-theme={theme} data-text={prefs.textSize} data-contrast={prefs.highContrast ? "high" : undefined}
      data-motion={prefs.reduceMotion ? "reduce" : undefined}>
      <FeedbackProvider>
        <Suspense fallback={<div className="loading" style={{ padding: 32 }}><span className="spinner" /> Loading…</div>}>{page}</Suspense>
      </FeedbackProvider>
    </div>
  );
}

export default function App() {
  return <AppProvider><Pages /><Trail /></AppProvider>;
}
