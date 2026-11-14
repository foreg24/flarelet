import { useEffect } from "react";
import { AppProvider, useRoute } from "./state";
import Explorer from "./pages/Explorer";
import Landing from "./pages/Landing";
import Overview from "./pages/Overview";
import Analysis from "./pages/Analysis";
import Forecast from "./pages/Forecast";
import MapPage from "./pages/MapPage";
import Kit from "./pages/Kit";
import RegisterKit from "./pages/RegisterKit";
import Emergency from "./pages/Emergency";
import About from "./pages/About";
import "./redesign.css";

function Pages() {
  const route = useRoute();
  useEffect(() => {
    // The redesign is dark only; the classic dashboard keeps its own theme switch.
    if (route !== "explorer") document.documentElement.dataset.theme = "dark";
  }, [route]);

  if (route === "explorer") return <Explorer />;
  return (
    <div className="fx-root">
      {route === "landing" && <Landing />}
      {route === "overview" && <Overview />}
      {route === "analysis" && <Analysis />}
      {route === "forecast" && <Forecast />}
      {route === "map" && <MapPage />}
      {route === "kit" && <Kit />}
      {route === "kit-register" && <RegisterKit />}
      {route === "emergency" && <Emergency />}
      {route === "about" && <About />}
    </div>
  );
}

export default function App() {
  return <AppProvider><Pages /></AppProvider>;
}
