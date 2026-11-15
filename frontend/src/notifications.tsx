// Notifications built from real data for the signed-in role and areas.
// Read/unread state is kept in this browser.
import { useMemo, useState } from "react";
import { getOrg, type Org } from "./orgs";
import { addDaysIso, load, save, useApp, useForecast, useHotspots, type Route } from "./state";
import { boxAround } from "./geo";
import { useEffect } from "react";

export type Severity = "critical" | "warning" | "info";

export interface Note {
  id: string;
  severity: Severity;
  title: string;
  body: string;
  region: string;
  time: string;     // ISO date
  action?: { label: string; route: Route };
}

const READ_KEY = "flarelet-read-notes";

export function useNotifications() {
  const { session, aoi, kit, coverage, prefs } = useApp();
  const role = session?.role ?? "guest";
  const fc = useForecast(aoi.bbox);
  const kitBox = kit ? boxAround(kit.lon, kit.lat, 25) : null;
  const near = useHotspots(role === "kit" ? kitBox : null, addDaysIso(coverage.last, -2), coverage.last, 500);
  const [org, setOrg] = useState<Org | null>(null);
  useEffect(() => { if (role === "emergency" && session?.uid) getOrg(session.uid).then(setOrg).catch(() => {}); }, [role, session?.uid]);
  const [read, setRead] = useState<string[]>(() => load(READ_KEY, []));

  const notes = useMemo<Note[]>(() => {
    const out: Note[] = [];
    const next = fc.data?.horizons[0];
    if (prefs.notify.forecast && next && next.p_above >= 0.6) {
      out.push({
        id: `fc-${aoi.id}-${next.month}`, severity: next.p_above >= 0.75 ? "critical" : "warning",
        title: `Above-normal burning likely in ${next.month}`,
        body: `${Math.round(next.p_above * 100)}% chance of above-normal activity next month (forecast, not detected fires).`,
        region: aoi.name, time: coverage.last, action: { label: "View forecast", route: "forecast" },
      });
    }
    if (role === "emergency" && fc.data) {
      const extreme = fc.data.tiles.filter((t) => t[2] >= 0.75).length;
      if (extreme) out.push({ id: `ops-extreme-${aoi.id}-${fc.data.issued}`, severity: "warning", title: `${extreme} extreme-risk cells`,
        body: "Cells with ≥75% chance of above-normal burning next month.", region: aoi.name, time: coverage.last, action: { label: "Open Extreme Risk", route: "ops-risk" } });
    }
    if (prefs.notify.kit && role === "kit" && kit && near.data && near.data.total > 0) {
      out.push({ id: `kit-${kit.id}-${coverage.last}`, severity: "critical", title: `${near.data.total} fire detections near ${kit.nickname}`,
        body: "Satellite hotspots within ~25 km in the last 3 days.", region: kit.areaName, time: coverage.last, action: { label: "Open My Kit", route: "kit" } });
    }
    if (role === "emergency" && org) {
      out.push({ id: `org-${org.id}-${org.status}`, severity: org.status === "approved" ? "info" : "warning",
        title: org.status === "approved" ? "Organisation verified" : "Verification pending",
        body: org.status === "approved" ? `${org.name} was approved by the Flarelet team.` : `${org.name} has access while the Flarelet team reviews it.`,
        region: org.area, time: (org.reviewed ?? org.created).slice(0, 10) });
    }
    if (prefs.notify.data) out.push({ id: `data-${coverage.last}`, severity: "info", title: "Satellite data updated", body: `NASA FIRMS detections are available through ${coverage.last}.`,
      region: "Global", time: coverage.last, action: { label: "Open map", route: "map" } });
    return out;
  }, [fc.data, near.data, org, role, aoi, kit, coverage.last, prefs.notify]);

  const unread = notes.filter((n) => !read.includes(n.id)).length;
  // Unread count on the app icon (installed app on iPhone 16.4+, Android, desktop Chrome/Edge).
  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (unread > 0) nav.setAppBadge?.(unread).catch(() => {}); else nav.clearAppBadge?.().catch(() => {});
  }, [unread]);
  const markRead = (ids: string[]) => { const r = [...new Set([...read, ...ids])].slice(-200); setRead(r); save(READ_KEY, r); };
  return { notes, unread, isRead: (id: string) => read.includes(id), markRead };
}
