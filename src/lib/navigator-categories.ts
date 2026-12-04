// How Hartford Navigator's categories map onto Wake Up Hartford's own.
// Used by scripts/import-navigator-resources.ts when it loads the weekly feed.
// A Navigator category missing here simply doesn't show up in that part of
// the app; the import logs any new ones so this list can be updated.

// The eight areas of the Life survey and Stabilization Plan.
export const PLAN_DOMAINS_BY_CATEGORY: Record<string, string[]> = {
  housing: ["housing"],
  hoarding: ["housing", "support"],
  utilities: ["housing", "debt"],
  food: ["food"],
  healthcare: ["health"],
  "mental-health": ["health"],
  dental: ["health"],
  "harm-reduction": ["health"],
  disability: ["health", "support"],
  cash: ["income"],
  benefits: ["income"],
  employment: ["income"],
  "job-training": ["income"],
  legal: ["legal"],
  immigration: ["legal"],
  safety: ["safety"],
  "violence-prevention": ["safety"],
  baby: ["support"],
  childcare: ["support"],
  youth: ["support"],
  senior: ["support"],
  education: ["support"],
  reentry: ["support"],
  transportation: ["support"],
};

// The needs a resident can pick on the Find Help page (HelpNeed in
// src/data/fixed-resources.ts). The import also adds "uninsured" to health and
// benefits listings about insurance.
export const HELP_TAGS_BY_CATEGORY: Record<string, string[]> = {
  housing: ["housing"],
  hoarding: ["housing"],
  utilities: ["rent"],
  cash: ["rent", "income"],
  benefits: ["income"],
  food: ["food"],
  healthcare: ["health"],
  "mental-health": ["health"],
  dental: ["health"],
  "harm-reduction": ["health"],
  disability: ["health"],
  legal: ["legal"],
  immigration: ["legal"],
  employment: ["jobs"],
  "job-training": ["jobs"],
  reentry: ["jobs"],
  education: ["education"],
  youth: ["youth"],
  baby: ["youth"],
  childcare: ["youth"],
};

export function mapCategories(categories: string[], table: Record<string, string[]>): string[] {
  return [...new Set(categories.flatMap((c) => table[c] ?? []))];
}

// Navigator has no insurance category, so health and benefits listings that
// talk about coverage also go under "Health insurance" on Find Help.
const INSURANCE_WORDS =
  /\b(uninsured|without insurance|no insurance|health insurance|insurance plans?|enroll\w*|coverage|healthcare advocate)\b/i;

export function helpTagsFor(categories: string[], text: string): string[] {
  const tags = mapCategories(categories, HELP_TAGS_BY_CATEGORY);
  const aboutCare = categories.includes("healthcare") || categories.includes("benefits");
  if (aboutCare && INSURANCE_WORDS.test(text)) tags.push("uninsured");
  return tags;
}
