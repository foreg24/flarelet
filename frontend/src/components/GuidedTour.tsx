import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { CircleHelp } from "lucide-react";
import { finishTutorial } from "../account";
import { go, load, path, save, useApp, type Lang, type Route } from "../state";

type Localized = Record<Lang, string>;
interface Step { route: Route; target: string; title: Localized; body: Localized }

const CORE: Step[] = [
  {
    route: "overview",
    target: "filters",
    title: { en: "Choose an area and dates", es: "Elige una zona y un rango de fechas" },
    body: {
      en: "The area selector defines where to look. The date range controls the map and detection count. Rondônia and Orinoquía are examples with historical coverage.",
      es: "El selector de zona define dónde mirar. El rango de fechas controla el mapa y el conteo de detecciones. Rondônia y Orinoquía son ejemplos con cobertura histórica.",
    },
  },
  {
    route: "overview",
    target: "recent",
    title: { en: "Read the recent activity summary", es: "Lee el resumen de actividad reciente" },
    body: {
      en: "Last 30 days compares recent activity with the same period in past years. Fire season shows the typical start, peak and end.",
      es: "Últimos 30 días compara la actividad reciente con el mismo periodo de años anteriores. Temporada de incendios muestra el inicio, pico y fin habituales.",
    },
  },
  {
    route: "map",
    target: "hotspot-map",
    title: { en: "Inspect a satellite detection", es: "Inspecciona una detección satelital" },
    body: {
      en: "Each dot is a satellite detection. Selecting one reveals its date, sensor and radiative power (FRP). Advanced filters the dots by sensor or FRP. You can draw an area with the map tools.",
      es: "Cada punto es una detección satelital. Al seleccionarlo verás la fecha, el sensor y la potencia radiativa (FRP). En Avanzado puedes filtrar por sensor o FRP. Las herramientas del mapa permiten dibujar una zona.",
    },
  },
  {
    route: "calendar",
    target: "calendar-daily",
    title: { en: "Read the daily calendar", es: "Lee el calendario diario" },
    body: {
      en: "Each cell represents a day. Stronger colors show more harmonized activity. Selecting a day opens its details. If the area has a drawn polygon, the calendar uses the rectangle around it.",
      es: "Cada celda representa un día. Los colores más intensos muestran mayor actividad armonizada. Al seleccionar un día verás su detalle. Si dibujaste un polígono, el calendario usa el rectángulo que lo rodea.",
    },
  },
  {
    route: "calendar",
    target: "calendar-monthly",
    title: { en: "Compare months with their historical average", es: "Compara los meses con su promedio histórico" },
    body: {
      en: "Each row is a year and each column is a month. In vs. normal, red means above the historical average for that month and blue means below.",
      es: "Cada fila es un año y cada columna es un mes. En vs. lo normal, el rojo indica actividad por encima del promedio histórico de ese mes y el azul indica actividad por debajo.",
    },
  },
  {
    route: "calendar",
    target: "calendar-critical",
    title: { en: "Identify critical periods", es: "Identifica los periodos críticos" },
    body: {
      en: "This card shows the dates when typical activity reaches at least half the seasonal peak and the share of annual activity they concentrate.",
      es: "Esta tarjeta muestra las fechas en que la actividad típica alcanza al menos la mitad del pico estacional y qué proporción de la actividad anual concentran.",
    },
  },
  {
    route: "forecast",
    target: "forecast-months",
    title: { en: "Interpret the forecast", es: "Interpreta el pronóstico" },
    body: {
      en: "Each percentage is the estimated chance of above-normal burning for that month. Select a month to see the local probabilities on the map. Advanced adds recent satellite detections.",
      es: "Cada porcentaje estima la probabilidad de actividad superior a lo normal para ese mes. Al elegir un mes, el mapa muestra las probabilidades locales. Avanzado añade las detecciones satelitales recientes.",
    },
  },
  {
    route: "analysis",
    target: "analysis-tabs",
    title: { en: "Compare sensors, patterns and anomalies", es: "Compara sensores, patrones y anomalías" },
    body: {
      en: "Harmonization compares MODIS and VIIRS before and after adjustment. Patterns shows season timing, Anomalies lists unusual months, and Data exports the series. Advanced changes the reference sensor and confidence threshold.",
      es: "Armonización compara MODIS y VIIRS antes y después del ajuste. Patrones muestra la temporada, Anomalías señala los meses atípicos y Datos exporta la serie. En Avanzado se ajustan el sensor de referencia y la confianza mínima.",
    },
  },
];

const PERSONAL: Step[] = [
  {
    route: "kit",
    target: "kit-details",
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
    target: "ops-outlook",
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
    if (window.location.pathname !== path(steps[index].route)) go(steps[index].route);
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
  if (!tour) return null;
  return (
    <button type="button" className={mobile ? "btn icon ghost" : "btn hide-mobile"} aria-label={label} title={label} translate="no" onClick={() => tour.move(0)}>
      <CircleHelp /> {!mobile && label}
    </button>
  );
}

export function TourPanel({ route }: { route: Route }) {
  const tour = useContext(Tour);
  const { prefs: { lang } } = useApp();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const spotlightRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const current = tour?.steps[tour.index];
  const targetName = current?.route === route ? current.target : undefined;
  const active = !!tour?.active;

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!active || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [active]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const spotlight = spotlightRef.current;
    const card = cardRef.current;
    const shell = dialog?.closest(".ds-app");
    if (!active || !dialog || !spotlight || !card || !shell) return;

    let target: HTMLElement | null = null;
    let frame = 0;
    const layout = () => {
      const next = targetName
        ? shell.querySelector<HTMLElement>(`[data-tour-target="${targetName}"]`)
          ?? shell.querySelector<HTMLElement>(`[data-tour-placeholder="${route}"]`)
        : null;
      const width = dialog.clientWidth;
      const height = dialog.clientHeight;
      const gap = 16;
      const narrow = width <= 900;
      const header = shell.querySelector(narrow ? ".ds-mobile-bar" : ".ds-top");
      const topEdge = next && header?.contains(next) ? 0 : Math.max(0, header?.getBoundingClientRect().bottom ?? 0);

      if (next && next !== target && !next.closest(".ds-top")) {
        const bounds = next.getBoundingClientRect();
        const visibleBottom = narrow ? height - card.offsetHeight - gap * 2 : height - gap;
        if (bounds.top < topEdge || bounds.bottom > visibleBottom) {
          const preferredTop = Math.max(topEdge + gap, (visibleBottom - bounds.height) / 2);
          window.scrollBy({ top: bounds.top - preferredTop, behavior: "instant" });
        }
      }
      if (next !== target) {
        if (target) resize.unobserve(target);
        target = next;
        if (target) resize.observe(target);
      }

      const bounds = target?.getBoundingClientRect();
      const left = Math.max(4, (bounds?.left ?? 0) - 5);
      const right = Math.min(width - 4, (bounds?.right ?? 0) + 5);
      const top = Math.max(topEdge, 4, (bounds?.top ?? 0) - 5);
      const bottom = Math.min(height - 4, (bounds?.bottom ?? 0) + 5);
      const visible = !!bounds && right > left && bottom > top;
      dialog.toggleAttribute("data-spotlight", visible);
      spotlight.hidden = !visible;
      if (visible) {
        spotlight.style.left = `${left}px`;
        spotlight.style.top = `${top}px`;
        spotlight.style.width = `${right - left}px`;
        spotlight.style.height = `${bottom - top}px`;
      }

      const { offsetWidth: cardWidth, offsetHeight: cardHeight } = card;
      const maxX = width - cardWidth - gap;
      const maxY = height - cardHeight - gap;
      let x = (width - cardWidth) / 2;
      let y = (height - cardHeight) / 2;
      if (visible) {
        x = (left + right - cardWidth) / 2;
        if (!narrow && right + gap <= maxX) {
          x = right + gap;
          y = (top + bottom - cardHeight) / 2;
        } else if (!narrow && left - cardWidth - gap >= gap) {
          x = left - cardWidth - gap;
          y = (top + bottom - cardHeight) / 2;
        } else if (bottom + gap <= maxY) {
          y = bottom + gap;
        } else if (top - cardHeight - gap >= gap) {
          y = top - cardHeight - gap;
        } else {
          y = height - bottom >= top ? maxY : gap;
        }
      }
      card.style.left = `${Math.max(gap, Math.min(maxX, x))}px`;
      card.style.top = `${Math.max(gap, Math.min(maxY, y))}px`;
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(layout); };
    const resize = new ResizeObserver(schedule);
    const content = shell.querySelector(".ds-content");
    const mutations = new MutationObserver(schedule);
    if (content) {
      resize.observe(content);
      mutations.observe(content, { childList: true, subtree: true });
    }
    resize.observe(dialog);
    resize.observe(card);
    window.addEventListener("scroll", schedule, { passive: true });
    layout();
    heading.current?.focus({ preventScroll: true });

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutations.disconnect();
      window.removeEventListener("scroll", schedule);
    };
  }, [active, targetName, route]);

  if (!tour?.active) return null;
  const { steps, move, finish } = tour;
  const step = steps[tour.index];
  const es = lang === "es";
  const last = tour.index === steps.length - 1;
  return (
    <dialog ref={dialogRef} className="guided-tour-overlay" aria-labelledby="guided-tour-title" aria-describedby="guided-tour-description"
      translate="no" lang={lang} onCancel={(event) => { event.preventDefault(); finish(); }}>
      <div ref={spotlightRef} className="guided-tour-spotlight" aria-hidden="true" hidden />
      <section className="card guided-tour" ref={cardRef}>
        <p className="label">{es ? "Tutorial guiado" : "Guided tour"} · {tour.index + 1} / {steps.length}</p>
        <h2 id="guided-tour-title" ref={heading} tabIndex={-1}>{step.title[lang]}</h2>
        <p id="guided-tour-description">{step.body[lang]}</p>
        <div className="row guided-tour-actions">
          <button type="button" className="btn ghost" onClick={finish}>{es ? "Saltar tutorial" : "Skip tour"}</button>
          <span className="spacer" />
          {tour.index > 0 && <button type="button" className="btn" onClick={() => move(tour.index - 1)}>{es ? "Atrás" : "Back"}</button>}
          <button type="button" className="btn primary" onClick={() => route !== step.route ? move(tour.index) : last ? finish() : move(tour.index + 1)}>
            {route !== step.route ? (es ? "Abrir vista" : "Open view") : last ? (es ? "Finalizar" : "Finish") : (es ? "Siguiente" : "Next")}
          </button>
        </div>
      </section>
    </dialog>
  );
}
