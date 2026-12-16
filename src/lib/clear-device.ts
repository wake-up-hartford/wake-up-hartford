import { supabase } from "@/integrations/supabase/client";
import { clearSurveyAnswers } from "@/lib/survey-answers";

// What the app keeps in this browser about the person using it: the sign-in
// (Supabase's "sb-" keys), saved address, survey answers, plan due dates and
// similar ("wuw…"), and this visit's pop-up flags ("wuh-…").
const LOCAL_PREFIXES = ["sb-", "wuw", "planDueDates:"];
const SESSION_PREFIXES = ["sb-", "wuw", "wuh-"];

function removeKeys(storage: Storage, prefixes: string[]) {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && prefixes.some((p) => k.startsWith(p))) keys.push(k);
  }
  keys.forEach((k) => storage.removeItem(k));
}

/** Removes everything this app saved in the browser. */
export function clearSavedData() {
  try { removeKeys(window.localStorage, LOCAL_PREFIXES); } catch { /* storage blocked */ }
  try { removeKeys(window.sessionStorage, SESSION_PREFIXES); } catch { /* storage blocked */ }
}

/**
 * Hides this page fast, for someone who may not be safe if it's seen. Clears
 * survey answers and opens Google in this page's place, so Back can't show them
 * again. It doesn't sign out, because a guest would lose their plan for good;
 * Start over in the menu does that.
 */
export function leavePageFast() {
  clearSurveyAnswers();
  document.body.style.display = "none"; // hidden at once, even on a slow connection
  window.location.replace("https://www.google.com/");
}

/**
 * For shared computers and tablets: signs out (guest or account), clears
 * everything saved in the browser, and reloads the start page, so the next
 * person sees nothing of the last one. Saved accounts and plans stay in the
 * database.
 */
export async function startOverOnThisDevice() {
  try {
    await supabase.auth.signOut();
  } catch {
    // Offline or already signed out: clearing the browser still ends the session here.
  }
  clearSavedData();
  window.location.replace("/");
}
