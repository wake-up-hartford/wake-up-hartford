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
  about: string | null;
  city: string | null;
  phone: string | null;
  languages: string[];
  eligibility: string | null;
  cost: string | null;
};

const shorten = (s: string | null, max: number) =>
  s && s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;

// Listings for the plan areas that need attention, taken in turn from each
// area so one busy area doesn't crowd out the rest. Hartford first.
export async function pickNavigatorForPlan(domains: string[], limit = 40): Promise<NavigatorPlanCandidate[]> {
  if (domains.length === 0) return [];
  const db = await admin();
  const { data, error } = await db
    .from("navigator_resources")
    .select("id, name, organization, description, plan_domains, city, phone, service_languages, eligibility_text, cost")
    .overlaps("plan_domains", domains);
  if (error) {
    console.error("Couldn't load Navigator listings", error.message);
    return [];
  }
  const rows = (data ?? []).sort((a, b) => {
    const ah = a.city?.toLowerCase() === "hartford" ? 0 : 1;
    const bh = b.city?.toLowerCase() === "hartford" ? 0 : 1;
    return ah - bh || a.name.localeCompare(b.name);
  });

  const queues = domains.map((d) => rows.filter((r) => r.plan_domains.includes(d)));
  const picked = new Map<string, (typeof rows)[number]>();
  for (let i = 0; picked.size < limit && queues.some((q) => i < q.length); i++) {
    for (const q of queues) {
      if (picked.size >= limit) break;
      const r = q[i];
      if (r && !picked.has(r.id)) picked.set(r.id, r);
    }
  }

  return [...picked.values()].map((r) => ({
    id: `${NAVIGATOR_ID_PREFIX}${r.id}`,
    name: r.name,
    organization: r.organization,
    domains: r.plan_domains.filter((d) => domains.includes(d)),
    about: shorten(r.description, 180),
    city: r.city,
    phone: r.phone,
    languages: r.service_languages,
    eligibility: shorten(r.eligibility_text, 120),
    cost: shorten(r.cost, 60),
  }));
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
        notes: r.eligibility_text,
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
};

// Listings for the needs picked on the Find Help page.
export async function listNavigatorForHelp(tags: string[]): Promise<NavigatorHelpListing[]> {
  if (tags.length === 0) return [];
  const db = await admin();
  const { data, error } = await db
    .from("navigator_resources")
    .select("id, url, name, organization, description, help_tags, phone, website, address, city, cost")
    .overlaps("help_tags", tags)
    .order("name");
  if (error) {
    console.error("Couldn't load Navigator listings", error.message);
    return [];
  }
  return (data ?? []).map((r) => ({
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
  }));
}
