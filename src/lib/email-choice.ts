import type { User } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

// Google sign-in leaves the site and comes back, so a choice made in the
// "NAACP can send me updates" boxes waits in the browser until it returns.
// "Start over" clears it ("wuw" keys).
const KEY = "wuw:emailChoice";
const MAX_AGE_MS = 15 * 60 * 1000;

/** Keeps the choice for the Google sign-in about to start. null means none was made. */
export function holdEmailChoice(optIn: boolean | null): void {
  try {
    // Always clear first, so one person's choice can't reach the next person.
    window.localStorage.removeItem(KEY);
    if (optIn !== null) window.localStorage.setItem(KEY, JSON.stringify({ optIn, savedAt: Date.now() }));
  } catch {
    // Storage is blocked. They can still choose in Your Profile.
  }
}

/** Saves the held choice, if there is one, to the account that just signed in with Google. */
export async function saveHeldEmailChoice(user: User): Promise<void> {
  let held: { optIn?: unknown; savedAt?: unknown } | null = null;
  try {
    held = JSON.parse(window.localStorage.getItem(KEY) ?? "null");
    window.localStorage.removeItem(KEY);
  } catch {
    return;
  }
  if (typeof held?.optIn !== "boolean" || typeof held.savedAt !== "number") return;
  if (Date.now() - held.savedAt > MAX_AGE_MS) return;
  if (!user.app_metadata.providers?.includes("google")) return;
  const { error } = await supabase.auth.updateUser({ data: { opt_in_updates: held.optIn } });
  if (error) toast.error("We couldn't save your choice about NAACP emails. You can set it in Your Profile.");
}
