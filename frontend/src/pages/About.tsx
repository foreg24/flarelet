import { MethodCard } from "../components/Cards";
import { AppShell, PageTitle } from "../layout/AppShell";
import { useApp, useCalendar } from "../state";

export default function About() {
  const { region } = useApp();
  const cal = useCalendar(region.bbox);
  return (
    <AppShell route="about">
      <PageTitle title="About Flarelet" subtitle="NASA Space Apps Challenge 2026 · Team Aphelion Flux Overdrive" />
      <section className="fx-panel" style={{ lineHeight: 1.6, color: "var(--fx-text-2)" }}>
        <p style={{ marginTop: 0 }}>
          Satellites have tracked active-fire hotspots for more than two decades, but the record is split across
          sensors whose data cannot be compared directly. Flarelet harmonizes NASA FIRMS detections from MODIS
          (2000–) and VIIRS (2012–) into one burning-activity calendar, then uses it to flag unusual conditions
          and forecast the next three months for early-warning teams, scientists and land managers.
        </p>
        <p style={{ marginBottom: 0 }}>
          Everything runs on free services: NASA FIRMS and GIBS, NOAA's ENSO index, OpenFreeMap, Vercel, Render and
          Hugging Face. The kit readings and the emergency resources shown in the app are demo data.
        </p>
      </section>
      <div className="fx-panel"><MethodCard res={cal.data} /></div>
    </AppShell>
  );
}
