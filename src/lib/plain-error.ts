// Messages we write for residents. Anything else that comes back from
// a failed request (a database error, or a whole error page when someone's tab
// is older than the latest release) is never shown to them.

export const BUSY_MESSAGE = "This feature is very busy today. Please try again tomorrow.";
export const PERSON_LIMIT_MESSAGE = "You've reached today's limit for this feature. Please try again tomorrow.";
export const PLAN_LIMIT_MESSAGE =
  "You've made several plans today. Please try again tomorrow, or open one of your saved plans.";
export const TOO_MANY_REQUESTS_MESSAGE = "Too many requests. Please try again in a minute.";
export const EMAIL_CHOICE_NOT_SAVED_MESSAGE = "We saved your profile, but not your email choice. Please try again.";

const FOR_RESIDENTS = new Set([
  BUSY_MESSAGE,
  PERSON_LIMIT_MESSAGE,
  PLAN_LIMIT_MESSAGE,
  TOO_MANY_REQUESTS_MESSAGE,
  EMAIL_CHOICE_NOT_SAVED_MESSAGE,
]);

/** What to show when a request fails: our own message, or "We couldn't …" and how to fix it. */
export function plainError(err: unknown, whatFailed: string): string {
  if (err instanceof Error && FOR_RESIDENTS.has(err.message)) return err.message;
  console.error(whatFailed, err);
  return `${whatFailed} Please refresh the page and try again.`;
}
