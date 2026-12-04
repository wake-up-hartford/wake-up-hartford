// Weekly import of Hartford Navigator's resource listings (hfdnavigator.com).
// Run by .github/workflows/import-navigator-resources.yml.
//
//   bun scripts/import-navigator-resources.ts            download, check, swap in
//   bun scripts/import-navigator-resources.ts --dry-run  download and check only
//
// Needs NAVIGATOR_FEED_TOKEN (the download password Navigator gave us), and
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (not for --dry-run).
//
// 1. Downloads the full resource list. Navigator refreshes it every Monday
//    around 5 a.m. Eastern.
// 2. Checks the file is complete and every listing has what the app needs.
// 3. Loads it into a holding table and calls apply_navigator_import(), which
//    checks the count and swaps it in at once. If anything fails, nothing
//    changes and the app keeps the last good copy until it expires.

import {
  HELP_TAGS_BY_CATEGORY,
  PLAN_DOMAINS_BY_CATEGORY,
  helpTagsFor,
  mapCategories,
} from "../src/lib/navigator-categories";

const FEED_URL = "https://wake-up-hartford-data.vercel.app/downloads/resources";
const INSERT_BATCH = 200;
const RETRY_WAITS_MS = [30_000, 120_000];

const dryRun = process.argv.includes("--dry-run");

function log(message: string) {
  console.log(`[${new Date().toISOString()}] ${message}`);
}

async function fetchJson(url: string, init?: RequestInit): Promise<any> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(120_000) });
      const text = await res.text();
      if (!res.ok) {
        const error = new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`);
        // A 4xx (other than 429, too many requests) won't fix itself, so don't wait and retry.
        if (res.status >= 400 && res.status < 500 && res.status !== 429) {
          (error as Error & { permanent?: boolean }).permanent = true;
        }
        throw error;
      }
      return text ? JSON.parse(text) : null;
    } catch (err) {
      if ((err as Error & { permanent?: boolean }).permanent || attempt >= RETRY_WAITS_MS.length) throw err;
      log(`Request failed (${(err as Error).message}); retrying in ${RETRY_WAITS_MS[attempt] / 1000}s`);
      await new Promise((r) => setTimeout(r, RETRY_WAITS_MS[attempt]));
    }
  }
}

const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const texts = (v: unknown) =>
  Array.isArray(v) ? v.map(text).filter((s): s is string => !!s) : [];
const date = (v: unknown) => {
  const s = text(v);
  return s && !isNaN(Date.parse(s)) ? new Date(s).toISOString() : null;
};

// Eligibility arrives either as plain text or as fields such as ageMin and
// populations. Either way, store one short sentence the app can show.
function eligibilityText(v: unknown): string | null {
  if (typeof v === "string") return text(v);
  if (!v || typeof v !== "object") return null;
  const e = v as Record<string, unknown>;
  const parts: string[] = [];
  const min = e.ageMin ?? e.minAge;
  const max = e.ageMax ?? e.maxAge;
  if (typeof min === "number" && typeof max === "number") parts.push(`Ages ${min} to ${max}`);
  else if (typeof min === "number") parts.push(`Ages ${min} and up`);
  else if (typeof max === "number") parts.push(`Up to age ${max}`);
  const populations = texts(e.populations);
  if (populations.length) parts.push(`For: ${populations.join(", ")}`);
  const housing = text(e.housingStatus);
  if (housing) parts.push(`Housing status: ${housing}`);
  if (e.insuranceRequired === true) parts.push("Insurance required");
  return parts.length ? parts.join(". ") : null;
}

async function supabase(path: string, body: unknown, prefer = "return=minimal") {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set");
  return fetchJson(`${url}/rest/v1/${path}`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: prefer,
    },
    body: JSON.stringify(body),
  });
}

async function main() {
  log(dryRun ? "Dry run: downloading and checking only" : "Importing Hartford Navigator resources");

  const token = process.env.NAVIGATOR_FEED_TOKEN;
  if (!token) throw new Error("NAVIGATOR_FEED_TOKEN must be set");
  const feed = await fetchJson(FEED_URL, { headers: { Authorization: `Bearer ${token}` } });

  // The whole file must be there before anything replaces the old copy.
  if (!feed || typeof feed !== "object") throw new Error("The download isn't a JSON object");
  if (!String(feed.schemaVersion ?? "").startsWith("1.")) {
    throw new Error(`Unexpected feed format version ${feed.schemaVersion}; check Navigator's developer notes`);
  }
  if (feed.complete !== true) throw new Error("Navigator marked this file as incomplete");
  if (!Array.isArray(feed.resources)) throw new Error("The download has no resource list");
  if (feed.resources.length !== feed.count) {
    throw new Error(`The file lists ${feed.resources.length} resources but says it has ${feed.count}`);
  }
  const generatedAt = date(feed.generatedAt);
  const expiresAt = date(feed.expiresAt);
  if (!generatedAt || !expiresAt) throw new Error("The file has no valid generatedAt or expiresAt date");
  if (Date.parse(expiresAt) <= Date.now()) throw new Error(`The file already expired on ${expiresAt}`);

  const seen = new Set<string>();
  const unmapped = new Set<string>();
  const rows = feed.resources.map((r: Record<string, any>, i: number) => {
    const id = text(r.id);
    const url = text(r.url);
    const name = text(r.name);
    if (!id || !url || !name) throw new Error(`Resource ${i + 1} is missing its id, url or name`);
    if (seen.has(id)) throw new Error(`Resource id ${id} appears twice`);
    seen.add(id);
    const categories = texts(r.categories);
    for (const c of categories) {
      if (!PLAN_DOMAINS_BY_CATEGORY[c] && !HELP_TAGS_BY_CATEGORY[c]) unmapped.add(c);
    }
    return {
      id,
      url,
      name,
      organization: text(r.organization),
      description: text(r.description),
      categories,
      plan_domains: mapCategories(categories, PLAN_DOMAINS_BY_CATEGORY),
      help_tags: helpTagsFor(categories, `${name} ${text(r.organization) ?? ""} ${text(r.description) ?? ""}`),
      address: text(r.location?.address),
      city: text(r.location?.city),
      state: text(r.location?.state),
      zip: text(r.location?.zip),
      phone: text(r.contact?.phone),
      website: text(r.contact?.website),
      email: text(r.contact?.email),
      hours: text(r.hours),
      cost: text(r.cost),
      how_to_apply: text(r.howToApply),
      tips: texts(r.tips),
      documents: texts(r.documents),
      service_languages: texts(r.serviceLanguages),
      eligibility_text: eligibilityText(r.eligibility),
      verified_at: date(r.verifiedAt),
      updated_at: date(r.updatedAt),
    };
  });

  const inPlans = rows.filter((r: { plan_domains: string[] }) => r.plan_domains.length).length;
  const inFindHelp = rows.filter((r: { help_tags: string[] }) => r.help_tags.length).length;
  log(`Ready: ${rows.length} resources, made ${generatedAt}, good until ${expiresAt}`);
  log(`${inPlans} can appear in Stabilization Plans and ${inFindHelp} on Find Help`);
  if (unmapped.size) {
    log(`New categories not yet mapped in src/lib/navigator-categories.ts: ${[...unmapped].join(", ")}`);
  }

  if (dryRun) {
    log("Dry run finished; nothing was written");
    return;
  }

  await supabase("rpc/start_navigator_import", {});
  for (let i = 0; i < rows.length; i += INSERT_BATCH) {
    await supabase("navigator_resources_staging", rows.slice(i, i + INSERT_BATCH));
  }
  log(`Loaded ${rows.length} rows into navigator_resources_staging`);
  const result = await supabase(
    "rpc/apply_navigator_import",
    { expected_count: rows.length, feed_generated_at: generatedAt, feed_expires_at: expiresAt },
    "return=representation",
  );
  log(`Applied: ${JSON.stringify(result)}`);
}

main().catch(async (err) => {
  console.error(`Import failed; the app keeps its last good copy until it expires. ${(err as Error).message}`);
  if (!dryRun) {
    // Best effort: record the failure so the team can see it in the database.
    try {
      await supabase("navigator_import_runs", {
        outcome: "failed",
        detail: { error: String((err as Error).message).slice(0, 1000) },
      });
    } catch {
      // The failure is already in the job's log.
    }
  }
  process.exit(1);
});
