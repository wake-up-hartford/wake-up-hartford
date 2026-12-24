// Labels and estimated costs for the features that cost money per use, shown
// on the admin Analytics page. Shared by the server and the page.
import type { PaidFeature } from "@/lib/usage-limits.server";

export const PAID_FEATURES: ReadonlyArray<{
  id: PaidFeature;
  label: string;
  /** Estimated US dollars per use. */
  costEach: number;
}> = [
  // Gemini 3.8 Flash at the 2027 rate ($1.50 per million tokens sent, $7.50
  // per million returned, thinking included), using upper estimates of about
  // 3,000 tokens sent and 600 returned for a story, and 10,000 and 1,500 for
  // a plan. Both run on "low" thinking. Check
  // https://ai.google.dev/gemini-api/docs/pricing if the model or its price
  // changes.
  { id: "building_story", label: "Building stories written (Gemini)", costEach: 0.01 },
  { id: "plan", label: "Plans written (Gemini)", costEach: 0.03 },
];
