// Turns Your Life survey answers into specific needs ("emergency shelter",
// "help paying rent"), and ranks Hartford Navigator listings by how well they
// fit those needs. Pure code: no database, so it can be tested on its own.

import { isJobsFirstStop } from "@/lib/jobs-first-stop";

export type Need = {
  id: string;
  /** How the plan writer sees this need. */
  label: string;
  /** Survey answers that signal this need. */
  answer: RegExp;
  /** Navigator categories that serve it. */
  categories?: string[];
  /** Navigator help tags that serve it. */
  tags?: string[];
  /** Words in a listing's name or description that serve it. */
  text?: RegExp;
};

export const NEEDS: Need[] = [
  { id: "shelter", label: "Emergency shelter or a place to stay", answer: /shelter|don't have a place to stay/i, text: /shelter|homeless/i },
  { id: "rent", label: "Help paying rent or mortgage", answer: /paying rent|behind on rent|worried about losing it|back rent/i, tags: ["rent"], text: /\brent(al)? (assistance|help|arrears)|back rent|eviction prevention|security deposit|mortgage (assistance|help)|foreclosure/i },
  { id: "eviction", label: "Facing eviction or housing court", answer: /eviction|housing court|have to leave soon/i, text: /eviction|tenant|housing court|landlord/i },
  { id: "new-home", label: "Finding a new place to live", answer: /finding a new place|with family or friends for now/i, categories: ["housing"], text: /housing search|apartment|affordable housing/i },
  { id: "vouchers", label: "Housing vouchers or subsidized housing", answer: /voucher|subsidized/i, text: /voucher|section 8|subsidi|public housing/i },
  { id: "repairs", label: "Repairs or unsafe conditions at home", answer: /repairs|unsafe conditions/i, text: /repair|\blead\b|weatheriz|code enforcement|healthy homes?/i },
  { id: "utilities", label: "Utility bills or back utilities", answer: /utilities/i, categories: ["utilities"], text: /utilit|heating|energy assistance|electric/i },
  { id: "food", label: "Enough food for the household", answer: /skip meals|running out|don't have enough|enough food|not sure what's out there/i, categories: ["food"], tags: ["food"] },
  { id: "uninsured", label: "No health insurance", answer: /^no, and i (pay|put off)/i, tags: ["uninsured"], text: /insurance|husky|medicaid|uninsured/i },
  { id: "mental-health", label: "Mental health or stress", answer: /mental health/i, categories: ["mental-health"] },
  { id: "substance-use", label: "Help with alcohol or drug use", answer: /alcohol or drug/i, categories: ["harm-reduction"], text: /recovery|substance|addiction/i },
  { id: "dental", label: "Dental care", answer: /dental/i, categories: ["dental"] },
  { id: "vision", label: "Vision care", answer: /vision/i, text: /vision|eye (care|exam)|eyeglass/i },
  { id: "medicines", label: "Medicines they can't afford", answer: /medicines/i, text: /prescription|pharmac|medication/i },
  { id: "health-care", label: "Health care soon", answer: /long-term condition|next few weeks|right away/i, categories: ["healthcare"] },
  { id: "jobs", label: "A job, steadier income or training", answer: /no income|part-time job|training or a credential|not enough for the basics|steady income or a job/i, categories: ["employment", "job-training"], tags: ["jobs"] },
  { id: "benefits", label: "Signing up for or appealing benefits", answer: /denied benefit|no income right now|i have no income/i, categories: ["benefits", "cash"], tags: ["income"] },
  { id: "debt", label: "Debt, collections or bills", answer: /collections|lawsuit|garnish|falling behind|payday|medical bills|debt under control/i, text: /\bdebts?\b|credit (counsel|repair|score|report)|financial (coach|counsel|literacy|empowerment)|budget|money management|tax (help|prep)/i },
  { id: "childcare", label: "Childcare", answer: /^childcare$/i, categories: ["childcare"] },
  { id: "children", label: "Caring for children", answer: /children under 18|^yes, both$/i, categories: ["youth", "baby", "childcare"], tags: ["youth"] },
  { id: "disability", label: "A disability or caring for an adult with one", answer: /disability/i, categories: ["disability"] },
  { id: "older-adult", label: "Caring for an older adult", answer: /older adult/i, categories: ["senior"] },
  { id: "record", label: "A criminal record or open charges", answer: /criminal record|open charges/i, categories: ["reentry"] },
  { id: "immigration", label: "Immigration status or an immigration case", answer: /immigration/i, categories: ["immigration"] },
  { id: "legal-aid", label: "Free legal help", answer: /can't afford a lawyer|didn't know free legal help|sorting out a legal problem|custody|family court/i, categories: ["legal"], tags: ["legal"] },
  { id: "domestic-violence", label: "Safety from someone at home, stalking or harassment", answer: /domestic violence|hurting or threatening|stalking|in danger right now|don't feel safe at home/i, categories: ["violence-prevention", "safety"], text: /domestic|abuse|survivor/i },
  { id: "community-violence", label: "Violence in the neighborhood", answer: /violence in the neighborhood/i, categories: ["violence-prevention"] },
  { id: "transportation", label: "No reliable ride", answer: /no reliable ride/i, categories: ["transportation"] },
  { id: "connection", label: "Support and connection", answer: /mostly on my own|no one right now|support and connection/i, text: /support group|peer|mentor|community center/i },
];

/** The needs a person's survey answers point to. */
export function needsFromAnswers(answers: string[]): Need[] {
  return NEEDS.filter((n) => answers.some((a) => n.answer.test(a.trim())));
}

export type RankableListing = {
  id: string;
  name: string;
  description: string | null;
  categories: string[] | null;
  help_tags: string[] | null;
  plan_domains: string[];
  city: string | null;
  service_languages: string[] | null;
};

/**
 * How directly a listing serves a need: 0 = not at all. Navigator's own
 * category counts most, then its help tag or the need named in the listing's
 * name, then a mention in its description.
 */
export function needFit(l: RankableListing, n: Need): number {
  let fit = 0;
  if (n.categories?.some((c) => l.categories?.includes(c))) fit += 3;
  if (n.tags?.some((t) => l.help_tags?.includes(t))) fit += 2;
  if (n.text?.test(l.name)) fit += 2;
  else if (n.text?.test(l.description ?? "")) fit += 1;
  return fit;
}

export function listingFitsNeed(l: RankableListing, n: Need): boolean {
  return needFit(l, n) > 0;
}

export type RankOptions = {
  /** Plan areas that need attention ("housing", "health", ...). */
  domains: string[];
  needs: Need[];
  spanish?: boolean;
  limit?: number;
  /** Breaks ties between equally good listings. Defaults to Math.random. */
  random?: () => number;
};

export type RankedListing<T> = { listing: T; fits: Need[] };

const PER_NEED = 4;

/**
 * Picks the listings the plan writer should see.
 * 1. For each specific need, the listings that serve it most directly, a few
 *    per need, taken in turn.
 * 2. Then the best of each plan area, taken in turn so one busy area doesn't
 *    crowd out the rest.
 * Ties go to Hartford, then Spanish (if asked), then a random tiebreak, so the
 * same names don't win every plan. For jobs, Capital Workforce Partners always
 * comes first.
 */
export function rankListingsForPlan<T extends RankableListing>(rows: T[], opts: RankOptions): RankedListing<T>[] {
  const { domains, needs, spanish = false, limit = 60, random = Math.random } = opts;
  type Scored = { listing: T; fit: Map<Need, number>; fits: Need[]; base: number; total: number; tiebreak: number };
  const scored: Scored[] = rows
    .map((listing) => {
      const fit = new Map(needs.map((n) => [n, needFit(listing, n)] as const).filter(([, f]) => f > 0));
      const base =
        (listing.city?.toLowerCase() === "hartford" ? 1 : 0) +
        (spanish && listing.service_languages?.includes("Spanish") ? 1 : 0);
      const total = [...fit.values()].reduce((a, b) => a + b, 0) + base;
      return { listing, fit, fits: [...fit.keys()], base, total, tiebreak: random() };
    })
    .filter((r) => r.fits.length > 0 || r.listing.plan_domains.some((d) => domains.includes(d)));

  const picked = new Map<string, Scored>();
  const takeInTurn = (queues: Scored[][], maxEach: number) => {
    for (let i = 0; i < maxEach && picked.size < limit; i++) {
      let any = false;
      for (const q of queues) {
        if (picked.size >= limit) break;
        // Skip ones already picked so each queue still gets its share.
        const next = q.find((r) => !picked.has(r.listing.id));
        if (next) {
          picked.set(next.listing.id, next);
          any = true;
        }
      }
      if (!any) break;
    }
  };

  const pinned = (r: Scored, n: Need) => (n.id === "jobs" && isJobsFirstStop(r.listing) ? 1 : 0);
  const needQueues = needs.map((n) =>
    scored
      .filter((r) => r.fit.has(n))
      .sort((a, b) => pinned(b, n) - pinned(a, n) || b.fit.get(n)! - a.fit.get(n)! || b.base - a.base || a.tiebreak - b.tiebreak),
  );
  takeInTurn(needQueues, PER_NEED);

  const byTotal = [...scored].sort((a, b) => b.total - a.total || a.tiebreak - b.tiebreak);
  takeInTurn(domains.map((d) => byTotal.filter((r) => r.listing.plan_domains.includes(d))), limit);

  return [...picked.values()].map(({ listing, fits }) => ({ listing, fits }));
}
