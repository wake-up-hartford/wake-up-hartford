// The city's code enforcement cases. Not every case is a violation, so use the
// result (set in the database by code_case_result) before calling one that.
export type CaseResult =
  | "violation" // open, and the city recorded a violation, order, fine or lien
  | "checking" // open, but no violation confirmed
  | "fixed"
  | "no_violation"
  | "closed" // closed for another reason, such as no access
  | "unknown"; // no status recorded

/** The city's status in plainer words, such as "Closed: No Violation". */
export function caseStatusText(status: string | null, result: CaseResult): string {
  if (!status?.trim()) return "Status not recorded";
  const words = status
    .replace(/^closed\s*[-–]?\s*/i, "")
    .replace(/^issued$/i, "Order issued")
    .replace(/\bNOV Issued\b/i, "Notice of violation issued")
    .replace(/\bNOV\b/g, "notice of violation")
    .replace(/\bWIP\b/g, "work in progress")
    .trim();
  const open = result === "violation" || result === "checking";
  if (open) return words;
  // The city closes a vacate case when it issues the order, so don't make the order sound over.
  if (!/^closed/i.test(status.trim())) return `${words} (case closed)`;
  return words ? `Closed: ${words}` : "Closed";
}
