// Labels and estimated costs for the features that cost money per use, shown
// on the admin Analytics page. Shared by the server and the page.
import type { PaidFeature } from "@/lib/usage-limits.server";

export const PAID_FEATURES: ReadonlyArray<{
  id: PaidFeature;
  label: string;
  /** Estimated US dollars per use, or null when it isn't billed per use. */
  costEach: number | null;
}> = [
  // Gemini 3.8 Flash at the 2027 rate ($1.50 per million tokens sent, $7.50
  // per million returned, thinking included), using upper estimates of about
  // 3,000 tokens sent and 4,000 returned for a story, and 6,000 and 8,000 for
  // a plan. Check https://ai.google.dev/gemini-api/docs/pricing if the model
  // or its price changes.
  { id: "building_story", label: "Building stories written (Gemini)", costEach: 0.035 },
  { id: "plan", label: "Plans written (Gemini)", costEach: 0.07 },
  // ElevenLabs bills in credits from the monthly plan, not per play.
  { id: "audio", label: "Stories read aloud (ElevenLabs)", costEach: null },
];
