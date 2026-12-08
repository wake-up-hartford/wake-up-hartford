// Counts for the admin Analytics page, worked out from rows the server reads.
// Kept apart from the server function so it can be checked on its own.

export type AnalyticsRange = "today" | "7d" | "all";

export type AnalyticsRows = {
  authUsers: Array<{ id: string; created_at: string; is_anonymous?: boolean }>;
  adminIds: Set<string>;
  events: Array<{ user_id: string; event_name: string; metadata: unknown; created_at: string }>;
  intakes: Array<{ user_id: string; created_at: string; survey_scores: unknown; followup: unknown }>;
  plans: Array<{ id: string; user_id: string; generated_at: string }>;
  steps: Array<{ plan_id: string; user_id: string; completed_at: string | null }>;
  feedback: Array<{ user_id: string; created_at: string }>;
};

const NEIGHBORHOOD_EVENTS = ["neighborhood_address_submit", "neighborhood_map_click", "neighborhood_map_tract_click"];
const ADDRESS_EVENTS = ["home_address_submit", "home_map_address_click"];

// Midnight today in Hartford, as a UTC time.
export function startOfTodayInHartford(now: Date): number {
  const local = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const offset = now.getTime() - local.getTime();
  local.setHours(0, 0, 0, 0);
  return local.getTime() + offset;
}

export function rangeStart(range: AnalyticsRange, now: Date): number {
  if (range === "today") return startOfTodayInHartford(now);
  if (range === "7d") return now.getTime() - 7 * 24 * 60 * 60 * 1000;
  return 0;
}

export function summarizeAnalytics(
  rows: AnalyticsRows,
  opts: { range: AnalyticsRange; excludeAdmins: boolean; now?: Date },
) {
  const since = rangeStart(opts.range, opts.now ?? new Date());
  const inRange = (iso: string | null | undefined) => !!iso && new Date(iso).getTime() >= since;
  const keep = (userId: string | null | undefined) =>
    !!userId && !(opts.excludeAdmins && rows.adminIds.has(userId));

  const ev = rows.events.filter((e) => keep(e.user_id) && inRange(e.created_at));
  const ins = rows.intakes.filter((i) => keep(i.user_id) && inRange(i.created_at));
  const pls = rows.plans.filter((p) => keep(p.user_id) && inRange(p.generated_at));
  const newUsers = rows.authUsers.filter((u) => keep(u.id) && inRange(u.created_at));
  const stepsDone = rows.steps.filter((s) => keep(s.user_id) && inRange(s.completed_at));

  // Visitors: anyone who arrived or did something in the period.
  const visitors = new Set<string>([
    ...newUsers.map((u) => u.id),
    ...ev.map((e) => e.user_id),
    ...ins.map((i) => i.user_id),
    ...pls.map((p) => p.user_id),
    ...stepsDone.map((s) => s.user_id),
  ]);

  // Plans made in the period, and how far people got with them.
  const stepsByPlan = new Map<string, { total: number; done: number }>();
  for (const s of rows.steps) {
    const cur = stepsByPlan.get(s.plan_id) ?? { total: 0, done: 0 };
    cur.total += 1;
    if (s.completed_at) cur.done += 1;
    stepsByPlan.set(s.plan_id, cur);
  }
  let plansStarted = 0;
  let plansCompleted = 0;
  for (const p of pls) {
    const s = stepsByPlan.get(p.id);
    if (s && s.done > 0) plansStarted += 1;
    if (s && s.total > 0 && s.done === s.total) plansCompleted += 1;
  }

  const meta = (m: unknown, key: string) => {
    const v = m && typeof m === "object" ? (m as Record<string, unknown>)[key] : null;
    return typeof v === "string" ? v.trim() : "";
  };
  const tidy = (s: string) => s.toLowerCase().replace(/[.,]/g, "").replace(/\s+/g, " ");

  const addressEvents = ev.filter((e) => ADDRESS_EVENTS.includes(e.event_name));
  const uniqueAddresses = new Set(addressEvents.map((e) => tidy(meta(e.metadata, "address"))).filter(Boolean));

  const neighborhoodEvents = ev.filter((e) => NEIGHBORHOOD_EVENTS.includes(e.event_name));
  const neighborhoodCounts = new Map<string, number>();
  for (const e of neighborhoodEvents) {
    const name = meta(e.metadata, "neighborhood");
    if (name) neighborhoodCounts.set(name, (neighborhoodCounts.get(name) ?? 0) + 1);
  }
  const topNeighborhoods = Array.from(neighborhoodCounts, ([name, count]) => ({ name, count })).sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name),
  );

  const usersWith = (names: string[]) =>
    new Set(ev.filter((e) => names.includes(e.event_name)).map((e) => e.user_id)).size;

  // Which areas surveys flagged "Needs help now".
  const needsHelpNow: Record<string, number> = {};
  let spanish = 0;
  for (const i of ins) {
    const scores = (i.survey_scores as { scores?: Record<string, string> } | null)?.scores ?? {};
    for (const [domain, level] of Object.entries(scores)) {
      if (level === "high") needsHelpNow[domain] = (needsHelpNow[domain] ?? 0) + 1;
    }
    if ((i.followup as { language?: string } | null)?.language === "es") spanish += 1;
  }

  return {
    range: opts.range,
    since: since ? new Date(since).toISOString() : null,
    excludedAdmins: opts.excludeAdmins ? rows.adminIds.size : 0,
    visitors: visitors.size,
    signups: newUsers.filter((u) => !u.is_anonymous).length,
    plans: {
      made: pls.length,
      started: plansStarted,
      completed: plansCompleted,
      stepsCheckedOff: stepsDone.length,
    },
    survey: {
      started: usersWith(["life_survey_start"]),
      finished: new Set(ins.map((i) => i.user_id)).size,
      spanish,
    },
    addresses: { lookups: addressEvents.length, unique: uniqueAddresses.size },
    neighborhoods: {
      lookups: neighborhoodEvents.length,
      unique: neighborhoodCounts.size,
      top: topNeighborhoods.slice(0, 10),
    },
    sections: {
      home: usersWith(ADDRESS_EVENTS),
      block: usersWith(NEIGHBORHOOD_EVENTS),
      life: usersWith(["life_survey_start"]),
    },
    needsHelpNow: Object.entries(needsHelpNow)
      .map(([domain, count]) => ({ domain, count }))
      .sort((a, b) => b.count - a.count),
    feedback: rows.feedback.filter((f) => keep(f.user_id) && inRange(f.created_at)).length,
  };
}
