// Server-side helpers for Hartford Navigator's listings (hfdnavigator.com),
// which scripts/import-navigator-resources.ts copies into the database every
// week. Call these only from server function handlers: they use the
// service-role client, because the listings aren't open to the public API.
//
// Plan steps store a resource id. Navigator listings are stored as
// "nav:<Navigator id>"; anything else is one of our own: an id from
// src/data/fixed-resources.ts, or from src/data/ct-resources.json for plans
// made before December 2026.

import archivedResources from "@/data/ct-resources.json";
import { FIXED_RESOURCES } from "@/data/fixed-resources";
import { NAVIGATOR_URL as NAVIGATOR_HOME, type PlanResource } from "@/lib/plan-types";
import { rankListingsForPlan, type Need } from "@/lib/plan-needs";
import { isJobsFirstStop } from "@/lib/jobs-first-stop";
import { isWarmingCenter, takesGuestsThrough211, warmingCentersOpen } from "@/lib/shelter-intake";

export const NAVIGATOR_ID_PREFIX = "nav:";

type ArchivedResource = (typeof archivedResources)[number];

// Our own resources, ready to show. The fixed list wins where ids match.
const localById = new Map<string, PlanResource>([
  ...(archivedResources as ArchivedResource[]).map((r): [string, PlanResource] => [
    r.id,
    {
      id: r.id,
      source: "local",
      name: r.name,
      organization: null,
      phone: r.phone && r.phone !== "n/a" ? r.phone : null,
      website: r.url || null,
      detailsUrl: null,
      address: r.town || null,
      hours: r.hours || null,
      notes: r.eligibility_notes || null,
      outdated: false,
    },
  ]),
  ...FIXED_RESOURCES.map((r): [string, PlanResource] => [
    r.id,
    {
      id: r.id,
      source: "local",
      name: r.name,
      organization: null,
      phone: r.phone ?? null,
      website: r.url,
      detailsUrl: null,
      address: r.area,
      hours: r.hours,
      notes: r.eligibility,
      outdated: false,
    },
  ]),
]);

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export type NavigatorFreshness = { fresh: boolean; expiresAt: string | null };

// The newest import that went through says how long the copy is good for.
// After that date Navigator asks us to stop showing the listings and send
// residents to hfdnavigator.com instead.
export async function getNavigatorFreshness(): Promise<NavigatorFreshness> {
  const db = await admin();
  const { data, error } = await db
    .from("navigator_import_runs")
    .select("feed_expires_at")
    .eq("outcome", "applied")
    .order("ran_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("Couldn't check the Navigator import", error.message);
    return { fresh: false, expiresAt: null };
  }
  const expiresAt = data?.feed_expires_at ?? null;
  return { fresh: !!expiresAt && Date.parse(expiresAt) > Date.now(), expiresAt };
}

export type NavigatorPlanCandidate = {
  id: string; // "nav:<Navigator id>"
  name: string;
  organization: string | null;
  domains: string[];
  /** The person's specific needs this listing fits. */
  fits: string[];
  about: string | null;
  city: string | null;
  phone: string | null;
  languages: string[];
  eligibility: string | null;
  cost: string | null;
};

// Navigator writes some groups as codes, such as "children_0_5".
const plainEligibility = (s: string | null) =>
  s &&
  s
    .replace(/\bchildren_(\d+)_(\d+)\b/g, "children ages $1 to $2")
    .replace(/\bchildren_k_(\d+)\b/g, "children in kindergarten to grade $1")
    .replace(/(?<=[a-z0-9])_(?=[a-z0-9])/gi, " ");

const shorten = (s: string | null, max: number) =>
  s && s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;

// The listings the plan writer sees: first those that fit the person's
// specific needs, then the best of each plan area that needs attention.
// See rankListingsForPlan in plan-needs.ts.
export async function pickNavigatorForPlan(
  domains: string[],
  needs: Need[],
  opts: { spanish?: boolean; limit?: number } = {},
): Promise<NavigatorPlanCandidate[]> {
  if (domains.length === 0 && needs.length === 0) return [];
  const db = await admin();
  const { data, error } = await db
    .from("navigator_resources")
    .select("id, name, organization, description, categories, help_tags, plan_domains, city, phone, service_languages, eligibility_text, cost");
  if (error) {
    console.error("Couldn't load Navigator listings", error.message);
    return [];
  }
  const ranked = rankListingsForPlan(data ?? [], { domains, needs, spanish: opts.spanish, limit: opts.limit ?? 60 });

  return ranked.map(({ listing: r, fits }) => {
    const inArea = r.plan_domains.filter((d) => domains.includes(d));
    return {
      id: `${NAVIGATOR_ID_PREFIX}${r.id}`,
      name: r.name,
      organization: r.organization,
      domains: inArea.length ? inArea : r.plan_domains,
      fits: fits.map((n) => n.label),
      about: shorten(r.description, 160),
      city: r.city,
      phone: r.phone,
      languages: r.service_languages,
      eligibility: shorten(plainEligibility(r.eligibility_text), 120),
      cost: shorten(r.cost, 60),
    };
  });
}

// Turns the resource ids saved on plan steps into what the plan page and PDF
// show. Ids that no longer match anything come back as null, except Navigator
// listings, which fall back to a link to hfdnavigator.com.
export async function resolvePlanResources(ids: (string | null | undefined)[]): Promise<Map<string, PlanResource>> {
  const out = new Map<string, PlanResource>();
  const navIds = new Set<string>();
  for (const id of ids) {
    if (!id || out.has(id)) continue;
    if (id.startsWith(NAVIGATOR_ID_PREFIX)) navIds.add(id.slice(NAVIGATOR_ID_PREFIX.length));
    else {
      const local = localById.get(id);
      if (local) out.set(id, local);
    }
  }
  if (navIds.size === 0) return out;

  const db = await admin();
  const [{ fresh }, { data, error }] = await Promise.all([
    getNavigatorFreshness(),
    db
      .from("navigator_resources")
      .select("id, url, name, organization, phone, website, address, city, hours, eligibility_text")
      .in("id", [...navIds]),
  ]);
  if (error) console.error("Couldn't load Navigator listings", error.message);
  const rows = new Map((data ?? []).map((r) => [r.id, r]));

  for (const navId of navIds) {
    const id = `${NAVIGATOR_ID_PREFIX}${navId}`;
    const r = rows.get(navId);
    if (!r) {
      // Navigator dropped or changed this listing since the plan was made.
      out.set(id, {
        id,
        source: "navigator",
        name: "Find current options on Hartford Navigator",
        organization: null,
        phone: null,
        website: null,
        detailsUrl: NAVIGATOR_HOME,
        address: null,
        hours: null,
        notes: "This listing is no longer on Hartford Navigator.",
        outdated: true,
      });
    } else if (!fresh) {
      // Our copy has expired: name only, and send people to Navigator for details.
      out.set(id, {
        id,
        source: "navigator",
        name: r.name,
        organization: r.organization,
        phone: null,
        website: null,
        detailsUrl: r.url,
        address: null,
        hours: null,
        notes: "Check Hartford Navigator for current details.",
        outdated: true,
      });
    } else {
      out.set(id, {
        id,
        source: "navigator",
        name: r.name,
        organization: r.organization && r.organization !== r.name ? r.organization : null,
        phone: r.phone,
        website: r.website,
        detailsUrl: r.url,
        address: [r.address, r.city].filter(Boolean).join(", ") || null,
        hours: r.hours,
        notes: plainEligibility(r.eligibility_text),
        outdated: false,
      });
    }
  }
  return out;
}

export type NavigatorHelpListing = {
  id: string;
  name: string;
  organization: string | null;
  description: string | null;
  tags: string[];
  phone: string | null;
  website: string | null;
  detailsUrl: string;
  address: string | null;
  cost: string | null;
  /** A shelter that takes new guests only through 2-1-1. */
  through211: boolean;
};

/**
 * Best fit first: listings that cover more of the picked needs, then ones in
 * Hartford, then a random order, so the same names don't top every list.
 * The exceptions are jobs, where Capital Workforce Partners always comes first,
 * and housing, where warming centers come first while they're open.
 */
export function orderForHelp<T extends { name: string; help_tags: string[]; city: string | null }>(
  rows: T[],
  tags: string[],
  random: () => number = Math.random,
): T[] {
  const warmingFirst = tags.includes("housing") && warmingCentersOpen();
  return rows
    .map((r) => ({
      r,
      pinned: (tags.includes("jobs") && isJobsFirstStop(r)) || (warmingFirst && isWarmingCenter(r)) ? 1 : 0,
      matches: r.help_tags.filter((t) => tags.includes(t)).length,
      hartford: r.city?.trim().toLowerCase() === "hartford" ? 1 : 0,
      tiebreak: random(),
    }))
    .sort(
      (a, b) =>
        b.pinned - a.pinned || b.matches - a.matches || b.hartford - a.hartford || a.tiebreak - b.tiebreak,
    )
    .map(({ r }) => r);
}

// Listings for the needs picked on the Find Help page, best fit first.
export async function listNavigatorForHelp(tags: string[]): Promise<NavigatorHelpListing[]> {
  if (tags.length === 0) return [];
  const db = await admin();
  const { data, error } = await db
    .from("navigator_resources")
    .select("id, url, name, organization, description, help_tags, phone, website, address, city, cost, how_to_apply")
    .overlaps("help_tags", tags);
  if (error) {
    console.error("Couldn't load Navigator listings", error.message);
    return [];
  }
  return orderForHelp(data ?? [], tags).map((r) => ({
    id: r.id,
    name: r.name,
    organization: r.organization && r.organization !== r.name ? r.organization : null,
    description: shorten(r.description, 220),
    tags: r.help_tags.filter((t) => tags.includes(t)),
    phone: r.phone,
    website: r.website,
    detailsUrl: r.url,
    address: [r.address, r.city].filter(Boolean).join(", ") || null,
    cost: shorten(r.cost, 80),
    through211: takesGuestsThrough211(r.how_to_apply),
  }));
}
