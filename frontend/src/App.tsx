import { Suspense, lazy, useEffect } from "react";
import { AppProvider, useApp, useRoute } from "./state";
import { FlameTrail } from "./components/FlameTrail";
import Landing from "./pages/Landing";
import Overview from "./pages/Overview";
import MapPage from "./pages/MapPage";
import type { OpsSection } from "./pages/Ops";

// Pages with heavy charts load on demand, so the first screen downloads less.
const Explorer = lazy(() => import("./pages/Explorer"));
const Calendar = lazy(() => import("./pages/Calendar"));
const Forecast = lazy(() => import("./pages/Forecast"));
const Analysis = lazy(() => import("./pages/Analysis"));
const Kit = lazy(() => import("./pages/Kit"));
const RegisterKit = lazy(() => import("./pages/RegisterKit"));
const Account = lazy(() => import("./pages/Account"));
const Alerts = lazy(() => import("./pages/Account").then((m) => ({ default: m.Alerts })));
const Ops = lazy(() => import("./pages/Ops"));
const OpsAccess = lazy(() => import("./pages/OpsAccess"));
const Admin = lazy(() => import("./pages/Admin"));
const About = lazy(() => import("./pages/About"));
import "./ds.css";
import "./ds-compat.css";

function Pages() {
  const route = useRoute();
  const { theme } = useApp();
  useEffect(() => {
    // The classic dashboard keeps its own theme switch; the rest follows the app theme.
    if (route !== "explorer") document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0B0B0C" : "#F7F7F5");
  }, [route, theme]);

  if (route === "explorer") return <Suspense fallback={null}><div className="explorer"><Explorer /></div></Suspense>;
  const page = (() => {
    switch (route) {
      case "landing": return <Landing />;
      case "overview": return <Overview />;
      case "map": return <MapPage />;
      case "calendar": return <Calendar />;
      case "forecast": return <Forecast />;
      case "analysis": return <Analysis />;
      case "kit": return <Kit />;
      case "kit-register": return <RegisterKit />;
      case "alerts": return <Alerts />;
      case "account": return <Account />;
      case "ops-access": return <OpsAccess />;
      case "admin": return <Admin />;
      case "about": return <About />;
      default: return route.startsWith("ops") ? <Ops key={route} section={route as OpsSection} /> : <Landing />;
    }
  })();
  return (
    <div className="ds" data-theme={theme}>
      <Suspense fallback={<div className="loading" style={{ padding: 32 }}><span className="spinner" /> Loading…</div>}>{page}</Suspense>
    </div>
  );
}

export default function App() {
  return <AppProvider><Pages /><FlameTrail /></AppProvider>;
}
