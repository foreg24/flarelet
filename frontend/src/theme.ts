import { useCallback, useEffect, useState } from "react";

const TOKENS = [
  "surface", "surface-2", "surface-3", "text", "text-2", "muted", "grid", "axis", "accent", "accent-2",
  "series-modis", "series-viirs", "series-harm",
  "seq-0", "seq-1", "seq-2", "seq-3", "seq-4", "seq-5", "seq-6",
  "div-0", "div-1", "div-2", "div-3", "div-4", "div-5", "div-6",
  "int-low", "int-med", "int-high",
  "status-critical", "status-serious", "status-good",
] as const;

export type ThemeName = "dark" | "light";
export type Theme = Record<(typeof TOKENS)[number], string> & { dark: boolean; seq: string[]; div: string[] };

const STORAGE_KEY = "flareonix-theme";

function readTheme(): Theme {
  const css = getComputedStyle(document.documentElement);
  const t = Object.fromEntries(TOKENS.map((k) => [k, css.getPropertyValue(`--${k}`).trim()])) as unknown as Theme;
  t.dark = document.documentElement.dataset.theme !== "light";
  t.seq = [0, 1, 2, 3, 4, 5, 6].map((i) => t[`seq-${i}` as keyof Theme] as string);
  t.div = [0, 1, 2, 3, 4, 5, 6].map((i) => t[`div-${i}` as keyof Theme] as string);
  return t;
}

function initialThemeName(): ThemeName {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch { /* storage unavailable */ }
  return "dark"; // the design is dark-first
}

// Apply before first render so charts read the right tokens.
document.documentElement.dataset.theme = initialThemeName();

/** CSS tokens as JS values plus a toggle; the dark theme is the default. */
export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState(readTheme);
  useEffect(() => {
    const obs = new MutationObserver(() => setTheme(readTheme()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);
  const toggle = useCallback(() => {
    const next: ThemeName = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* ignore */ }
  }, []);
  return [theme, toggle];
}
