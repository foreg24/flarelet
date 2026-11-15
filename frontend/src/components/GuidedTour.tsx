import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { CircleHelp } from "lucide-react";
import { finishTutorial } from "../account";
import { go, load, save, useApp, type Lang, type Route } from "../state";

type Localized = Record<Lang, string>;
interface Step { route: Route; title: Localized; body: Localized }

const CORE: Step[] = [
  {
    route: "overview",
    title: { en: "Choose an area and read the summary", es: "Elige una zona y lee el resumen" },
    body: {
      en: "Open the area selector above and try Rondônia or Orinoquía. The date filter controls the map and detection count. The 30-day card compares recent activity with the same period in past years. The fire season card shows the typical start, peak and end.",
      es: "Abre el selector de zona y prueba Rondônia u Orinoquía. El filtro de fechas controla el mapa y el conteo de detecciones. La tarjeta de 30 días compara la actividad reciente con el mismo periodo de años anteriores. La tarjeta de temporada muestra el inicio, pico y fin habituales.",
    },
  },
  {
    route: "map",
    title: { en: "Inspect a satellite detection", es: "Inspecciona una detección satelital" },
    body: {
      en: "Pick a date range and click a dot to see its date, sensor and fire radiative power (FRP, in MW). The same fire can produce several detections. In Advanced, filter by sensor or FRP. Try drawing an area: the calendar and historical analysis use the rectangle that encloses it.",
      es: "Elige un rango de fechas y pulsa un punto para ver su fecha, sensor y potencia radiativa (FRP, en MW). Un mismo incendio puede generar varias detecciones. En Avanzado, filtra por sensor o FRP. Prueba dibujar una zona: el calendario y el análisis histórico usan el rectángulo que la contiene.",
    },
  },
  {
    route: "calendar",
    title: { en: "Read the burning activity calendar", es: "Lee el calendario de actividad de quema" },
    body: {
      en: "Change the year and select a day or month to inspect its detections. Stronger colors in Activity mean more harmonized activity. Switch to vs. normal to compare months with their historical average: red is above and blue is below. Check Critical periods for the busiest parts of a typical season.",
      es: "Cambia de año y selecciona un día o mes para ver sus detecciones. Los colores más intensos en Actividad indican mayor actividad armonizada. Cambia a vs. lo normal para comparar cada mes con su promedio histórico: rojo por encima y azul por debajo. Consulta Periodos críticos para ver las semanas de mayor actividad típica.",
    },
  },
  {
    route: "forecast",
    title: { en: "Interpret the forecast", es: "Interpreta el pronóstico" },
    body: {
      en: "Select one of the next three months. Its percentage is the estimated chance of above-normal burning for that month. The map colors show local probabilities. Open Advanced to overlay recent satellite detections and read Model performance to compare the forecast with the seasonal baseline.",
      es: "Selecciona uno de los próximos tres meses. El porcentaje estima la probabilidad de actividad superior a lo normal para ese mes. Los colores del mapa muestran probabilidades locales. Abre Avanzado para superponer detecciones recientes y consulta Rendimiento del modelo para compararlo con la referencia estacional.",
    },
  },
  {
    route: "analysis",
    title: { en: "Compare sensors, patterns and anomalies", es: "Compara sensores, patrones y anomalías" },
    body: {
      en: "Harmonization compares MODIS and VIIRS before and after adjustment. Activity is measured in fire cell-days: one grid cell with a detection on one day. Open Patterns for season timing, Anomalies for unusual months and Data to export the series. Advanced lets you change the reference sensor and minimum detection confidence.",
      es: "Armonización compara MODIS y VIIRS antes y después del ajuste. La actividad se mide en celdas-día: una celda de la cuadrícula con detección en un día. Abre Patrones para ver la temporada, Anomalías para encontrar meses atípicos y Datos para exportar la serie. En Avanzado puedes cambiar el sensor de referencia y la confianza mínima de detección.",
    },
  },
];

const PERSONAL: Step[] = [
  {
    route: "kit",
    title: { en: "Connect a kit and manage your alerts", es: "Conecta un kit y administra tus alertas" },
    body: {
      en: "In My Kit, pair a device using its printed code. Open Alerts from the menu to manage notifications and Settings to change your language, appearance and accessibility preferences.",
      es: "En Mi kit, vincula un dispositivo con su código impreso. Abre Alertas desde el menú para gestionar las notificaciones y Configuración para cambiar el idioma, la apariencia y las opciones de accesibilidad.",
    },
  },
];

const OPERATIONS: Step[] = [
  {
    route: "ops",
    title: { en: "Explore the operations workspace", es: "Explora el panel de operaciones" },
    body: {
      en: "Use the operations menu to review active detections, above-normal risk, incidents, alerts and reports. The map and calendar provide satellite context for the selected area.",
      es: "Usa el menú de operaciones para consultar detecciones activas, riesgo por encima de lo normal, incidentes, alertas e informes. El mapa y el calendario aportan contexto satelital para la zona seleccionada.",
    },
  },
];

interface TourControls {
  active: boolean;
  index: number;
  steps: Step[];
  move: (step: number) => void;
  finish: () => void;
}

const Tour = createContext<TourControls | null>(null);

export function GuidedTourProvider({ children }: { children: ReactNode }) {
  const { authReady, session, guestEntry } = useApp();
  const uid = session?.uid;
  const identity = uid ? `user:${uid}` : `guest:${guestEntry}`;
  const accountKey = `flarelet-tutorial-finished:${uid}`;
  const finished = useRef(new Set<string>());
  const [progress, setProgress] = useState<{ identity: string; step: number | null }>();
  const steps = uid ? [...CORE, ...(session.role === "emergency" ? OPERATIONS : PERSONAL)] : CORE;
  const step = progress?.identity === identity
    ? progress.step
    : !finished.current.has(identity) && (!uid || (session.tutorialPending && !load(accountKey, false))) ? 0 : null;

  const move = (index: number) => {
    setProgress({ identity, step: index });
    go(steps[index].route);
  };

  const finish = () => {
    finished.current.add(identity);
    setProgress({ identity, step: null });
    if (uid && session.tutorialPending) {
      save(accountKey, true);
      void finishTutorial(uid).catch(() => { /* the browser keeps the dismissal if Firestore is unavailable */ });
    }
  };

  return (
    <Tour.Provider value={{ active: authReady && step != null, index: step ?? 0, steps, move, finish }}>
      {children}
    </Tour.Provider>
  );
}

export function TourButton({ mobile = false }: { mobile?: boolean }) {
  const tour = useContext(Tour);
  const { prefs: { lang } } = useApp();
  const label = lang === "es" ? "Tutorial" : "Tour";
  if (!tour || tour.active) return null;
  return (
    <button type="button" className={mobile ? "btn icon ghost" : "btn hide-mobile"} aria-label={label} translate="no" onClick={() => tour.move(0)}>
      <CircleHelp /> {!mobile && label}
    </button>
  );
}

export function TourPanel({ route }: { route: Route }) {
  const tour = useContext(Tour);
  const { prefs: { lang } } = useApp();
  const heading = useRef<HTMLHeadingElement>(null);
  const active = tour?.active;
  const index = tour?.index;
  useEffect(() => { if (active) heading.current?.focus({ preventScroll: true }); }, [active, index, route]);
  if (!tour?.active) return null;
  const { steps, move, finish } = tour;
  const current = steps[tour.index];
  const es = lang === "es";
  const last = tour.index === steps.length - 1;
  return (
    <section className="card guided-tour" aria-labelledby="guided-tour-title" translate="no" lang={lang}>
      <p className="label">{es ? "Tutorial guiado" : "Guided tour"} · {tour.index + 1} / {steps.length}</p>
      <h2 id="guided-tour-title" ref={heading} tabIndex={-1}>{current.title[lang]}</h2>
      <p>{current.body[lang]}</p>
      <div className="row guided-tour-actions">
        <button type="button" className="btn ghost" onClick={finish}>{es ? "Saltar tutorial" : "Skip tour"}</button>
        <span className="spacer" />
        {tour.index > 0 && <button type="button" className="btn" onClick={() => move(tour.index - 1)}>{es ? "Atrás" : "Back"}</button>}
        <button type="button" className="btn primary" onClick={() => route !== current.route ? move(tour.index) : last ? finish() : move(tour.index + 1)}>
          {route !== current.route ? (es ? "Abrir vista" : "Open view") : last ? (es ? "Finalizar" : "Finish") : (es ? "Siguiente" : "Next")}
        </button>
      </div>
    </section>
  );
}
