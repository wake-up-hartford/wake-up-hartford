// Daily limits on the features that cost money per use (Gemini text and
// ElevenLabs audio), so a script or a stuck button can't run up the bill.
// Uses are counted in paid_feature_uses, which only the server can read or
// change. Don't count from user_events or saved plans: people can add or
// delete their own rows there.
import { getRequest } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type PaidFeature = "building_story" | "tract_story" | "audio" | "plan";

// Uses allowed in any 24 hours: per person (guest or account), and for the
// whole site. Raise these if real use comes close.
const LIMITS: Record<PaidFeature, { perPerson: number; site: number }> = {
  building_story: { perPerson: 10, site: 500 },
  tract_story: { perPerson: 10, site: 500 },
  audio: { perPerson: 10, site: 100 },
  plan: { perPerson: 5, site: 200 },
};

export const BUSY_MESSAGE = "This feature is very busy today. Please try again tomorrow.";
export const PERSON_LIMIT_MESSAGE = "You've reached today's limit for this feature. Please try again tomorrow.";
const PLAN_LIMIT_MESSAGE =
  "You've made several plans today. Please try again tomorrow, or open one of your saved plans.";
const NO_SESSION_MESSAGE = "Please refresh the page and try again.";

/** The signed-in or guest user making this request, or null if none. */
export async function callerId(): Promise<string | null> {
  const auth = getRequest()?.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return null;
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  return error ? null : (data.user?.id ?? null);
}

/** Checks both limits and records one use, in one step in the database. */
async function claim(
  feature: PaidFeature,
  userId: string,
): Promise<{ error: string } | { error: null; useId: number }> {
  const limits = LIMITS[feature];
  const { data, error } = await supabaseAdmin.rpc("claim_paid_use", {
    feature_name: feature,
    person: userId,
    person_limit: limits.perPerson,
    site_limit: limits.site,
  });
  const row = data?.[0];
  // If we can't check the limit, don't spend money.
  if (error || !row) throw new Error(`Couldn't check usage: ${error?.message ?? "no answer"}`);
  if (row.result === "ok" && row.use_id !== null) return { error: null, useId: row.use_id };
  if (row.result === "person") {
    return { error: feature === "plan" ? PLAN_LIMIT_MESSAGE : PERSON_LIMIT_MESSAGE };
  }
  console.warn(`Site-wide daily limit reached for ${feature}`);
  return { error: BUSY_MESSAGE };
}

/**
 * Checks the caller and the daily limits, and records one use.
 * Returns an error message to show, or null to go ahead.
 */
export async function claimUse(feature: Exclude<PaidFeature, "plan">): Promise<string | null> {
  const userId = await callerId();
  if (!userId) return NO_SESSION_MESSAGE;
  return (await claim(feature, userId)).error;
}

/** The same for a plan. Keep the use id, to give it back if the AI service is down. */
export async function claimPlanUse(userId: string) {
  return claim("plan", userId);
}

/** Gives a use back when the AI service refused the request, so it cost nothing. */
export async function returnUse(useId: number): Promise<void> {
  const { error } = await supabaseAdmin.from("paid_feature_uses").delete().eq("id", useId);
  if (error) console.error("Couldn't give a use back", error.message);
}
