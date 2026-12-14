// Daily limits on the features that cost money per use (Gemini text and
// ElevenLabs audio), so a script or a stuck button can't run up the bill.
// Each use is logged in user_events (server-side, with the service role);
// people can add rows there for themselves but never delete them.
import { getRequest } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type PaidFeature = "building_story" | "tract_story" | "audio";

// Uses allowed in any 24 hours: per person (guest or account), and for the
// whole site. Raise these if real use comes close.
const LIMITS: Record<PaidFeature, { perPerson: number; site: number }> = {
  building_story: { perPerson: 10, site: 500 },
  tract_story: { perPerson: 10, site: 500 },
  audio: { perPerson: 10, site: 100 },
};

// Plans are counted from stabilization_plans, so they need no extra logging.
export const PLAN_LIMITS = { perPerson: 5, site: 200 };

const DAY_MS = 24 * 60 * 60 * 1000;
const since = () => new Date(Date.now() - DAY_MS).toISOString();

export const BUSY_MESSAGE = "This feature is very busy today. Please try again tomorrow.";
export const PERSON_LIMIT_MESSAGE = "You've reached today's limit for this feature. Please try again tomorrow.";
const NO_SESSION_MESSAGE = "Please refresh the page and try again.";

/** The signed-in or guest user making this request, or null if none. */
export async function callerId(): Promise<string | null> {
  const auth = getRequest()?.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return null;
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  return error ? null : (data.user?.id ?? null);
}

async function countUses(eventName: string, userId?: string): Promise<number> {
  let q = supabaseAdmin
    .from("user_events")
    .select("id", { count: "exact", head: true })
    .eq("event_name", eventName)
    .gte("created_at", since());
  if (userId) q = q.eq("user_id", userId);
  const { count, error } = await q;
  if (error) throw new Error(`Couldn't check usage: ${error.message}`);
  return count ?? 0;
}

/**
 * Checks the caller and the daily limits, and logs one use.
 * Returns an error message to show, or null to go ahead.
 */
export async function claimUse(feature: PaidFeature): Promise<string | null> {
  const userId = await callerId();
  if (!userId) return NO_SESSION_MESSAGE;
  const eventName = `paid_${feature}`;
  const limits = LIMITS[feature];
  const [mine, all] = await Promise.all([countUses(eventName, userId), countUses(eventName)]);
  if (mine >= limits.perPerson) return PERSON_LIMIT_MESSAGE;
  if (all >= limits.site) {
    console.warn(`Site-wide daily limit reached for ${feature}`);
    return BUSY_MESSAGE;
  }
  await supabaseAdmin.from("user_events").insert({ user_id: userId, event_name: eventName, metadata: {} });
  return null;
}

/** Daily plan limits, counted from saved plans. Returns an error message or null. */
export async function checkPlanLimit(userId: string): Promise<string | null> {
  const count = async (onlyMine: boolean) => {
    let q = supabaseAdmin
      .from("stabilization_plans")
      .select("id", { count: "exact", head: true })
      .gte("generated_at", since());
    if (onlyMine) q = q.eq("user_id", userId);
    const { count: n, error } = await q;
    if (error) throw new Error(`Couldn't check usage: ${error.message}`);
    return n ?? 0;
  };
  const [mine, all] = await Promise.all([count(true), count(false)]);
  if (mine >= PLAN_LIMITS.perPerson) return "You've made several plans today. Please try again tomorrow, or open one of your saved plans.";
  if (all >= PLAN_LIMITS.site) {
    console.warn("Site-wide daily plan limit reached");
    return BUSY_MESSAGE;
  }
  return null;
}
