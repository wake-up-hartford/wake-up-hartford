export type StepRow = {
  id: string;
  week: number;
  domain: string;
  title: string;
  detail: string | null;
  resource_id: string | null;
  step_order: number;
  completed_at: string | null;
  // Filled in by getPlan on the server; older callers may leave it out.
  resource?: PlanResource | null;
};

// A plan step's resource, ready to show. "navigator" listings come from
// Hartford Navigator (hfdnavigator.com); "local" ones from ct-resources.json.
export type PlanResource = {
  id: string;
  source: "navigator" | "local";
  name: string;
  organization: string | null;
  phone: string | null;
  website: string | null;
  detailsUrl: string | null; // the listing on hfdnavigator.com
  address: string | null;
  hours: string | null;
  notes: string | null;
  outdated: boolean; // our copy expired or the listing was dropped
};

export const NAVIGATOR_CREDIT = "Resource information from Hartford Navigator";
export const NAVIGATOR_URL = "https://www.hfdnavigator.com";

export type PlanShape = {
  /** What the plan is written in. Missing on plans made before December 24, 2026. */
  language?: "en" | "es";
  priority_summary: string;
  crisis_flags: { note: string; hotline: string }[];
  weeks: { week: number; focus: string; steps: unknown[] }[];
};
