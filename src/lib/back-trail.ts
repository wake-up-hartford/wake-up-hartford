import { useLayoutEffect, useSyncExternalStore } from "react";
import { useRouterState } from "@tanstack/react-router";

// Remembers the pages someone moved through on this visit, so each page's top
// back link can return them to the one they came from. It's kept in this tab
// only, and "Start over" clears it ("wuw" keys). Addresses stay out of the web
// address on purpose: "Start over" can't clear a shared computer's history.

declare module "@tanstack/react-router" {
  interface HistoryState {
    /** Tells Your Home to reopen the address report that was open. */
    reopenReport?: boolean;
  }
}

export type TrailPage = { path: string; search: Record<string, unknown> };

const TRAIL_KEY = "wuw.trail";
const REPORT_KEY = "wuw.openHomeReport";
const NO_TRAIL: TrailPage[] = [];

// The main sections. Arriving at one starts the trail again.
const SECTIONS = ["/", "/dashboard", "/life", "/home", "/neighborhood", "/profile"];
// Sign-in and setup pages are never somewhere to go back to.
const NEVER_RETURN_TO = ["/auth", "/reset-password", "/onboarding/address"];

/** The trail after arriving at `page`. Returning to a page drops what came after it. */
export function nextTrail(trail: TrailPage[], page: TrailPage): TrailPage[] {
  if (NEVER_RETURN_TO.includes(page.path)) return trail;
  if (SECTIONS.includes(page.path)) return [page];
  const seen = trail.findIndex((p) => p.path === page.path);
  return [...(seen === -1 ? trail : trail.slice(0, seen)), page];
}

/** The page someone was on before `path`, passing over any page `skip` matches. */
export function cameFrom(
  trail: TrailPage[],
  path: string,
  skip: (path: string) => boolean = () => false,
): TrailPage | undefined {
  const here = trail.findIndex((p) => p.path === path);
  return (here === -1 ? trail : trail.slice(0, here)).filter((p) => !skip(p.path)).pop();
}

let trail: TrailPage[] | null = null;
let openReport: string | null | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function getTrail(): TrailPage[] {
  if (!trail) {
    try {
      trail = JSON.parse(sessionStorage.getItem(TRAIL_KEY) ?? "[]") as TrailPage[];
    } catch {
      trail = NO_TRAIL;
    }
  }
  return trail;
}

export function useBackTrail(): TrailPage[] {
  return useSyncExternalStore(subscribe, getTrail, () => NO_TRAIL);
}

/** Adds each page to the trail as it opens. Rendered once, in the root route. */
export function BackTrailRecorder() {
  const page = useRouterState({ select: (s) => s.matches[s.matches.length - 1] });
  const found = !!page && page.routeId !== "__root__";
  const path = page?.pathname ?? "/";
  const search = JSON.stringify(page?.search ?? {});
  // A layout effect, so a new page's back link is right before it's first seen.
  useLayoutEffect(() => {
    if (!found) return;
    trail = nextTrail(getTrail(), { path: path.replace(/(.)\/$/, "$1"), search: JSON.parse(search) });
    try { sessionStorage.setItem(TRAIL_KEY, JSON.stringify(trail)); } catch { /* storage blocked */ }
    listeners.forEach((l) => l());
  }, [found, path, search]);
  return null;
}

/** The address whose report is open on Your Home, or null. */
export function getOpenHomeReport(): string | null {
  if (openReport === undefined) {
    try { openReport = sessionStorage.getItem(REPORT_KEY); } catch { openReport = null; }
  }
  return openReport;
}

export function setOpenHomeReport(address: string | null) {
  openReport = address;
  try {
    if (address) sessionStorage.setItem(REPORT_KEY, address);
    else sessionStorage.removeItem(REPORT_KEY);
  } catch { /* storage blocked */ }
  listeners.forEach((l) => l());
}

export function useOpenHomeReport(): string | null {
  return useSyncExternalStore(subscribe, getOpenHomeReport, () => null);
}
