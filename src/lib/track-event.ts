import { supabase } from "@/integrations/supabase/client";

export type TrackedEventName =
  | "neighborhood_address_submit"
  | "neighborhood_map_tract_click"
  | "neighborhood_map_click"
  | "home_address_submit"
  | "home_map_address_click"
  | "life_survey_start"
  | "life_survey_areas";

type JsonMetadata = Record<string, string | number | boolean | null>;

// One guest sign-in at a time, even if two lookups happen at once.
let pendingGuest: Promise<string | undefined> | null = null;

// Visitors who haven't signed in get a guest session, so the admin Analytics
// page can count every visitor and lookup. Guest sessions hold no name or email.
export async function currentUserId(): Promise<string | undefined> {
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session.user.id;
  pendingGuest ??= supabase.auth
    .signInAnonymously()
    .then(({ data: anon }) => anon.session?.user.id)
    .finally(() => {
      pendingGuest = null;
    });
  return pendingGuest;
}

export function trackEvent(eventName: TrackedEventName, metadata: JsonMetadata = {}): void {
  // Fire-and-forget; never block UI.
  void (async () => {
    try {
      const userId = await currentUserId();
      if (!userId) return;
      await supabase.from("user_events").insert({
        user_id: userId,
        event_name: eventName,
        metadata,
      });
    } catch {
      // Swallow analytics errors silently.
    }
  })();
}

/**
 * Wraps a call to a server function that needs a session (the AI stories and
 * audio), starting a guest session first if the visitor has none.
 */
export function withSession<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
  return async (...args: A): Promise<R> => {
    await currentUserId();
    return fn(...args);
  };
}
