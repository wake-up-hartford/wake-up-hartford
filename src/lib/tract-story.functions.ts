import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { GEMINI_CHAT_URL, GEMINI_MODEL } from "@/lib/gemini";
import { STORY_FACT_RULES } from "@/lib/story-rules";


// Generous size limits (well above what the app sends) keep anyone from
// sending the AI long text of their own.
const IndicatorInput = z.object({
  key: z.string().max(100),
  label: z.string().max(400),
  value: z.string().max(200),
  severity: z.string().max(40),
  note: z.string().max(1000).optional().default(""),
  stateAverage: z
    .object({ value: z.string().max(200), label: z.string().max(400) })
    .nullable()
    .optional(),
});

const Input = z.object({
  tractName: z.string().max(200),
  neighborhood: z.string().max(200),
  stateFips: z.string().regex(/^\d{2}$/).optional(),
  tone: z.enum(["warm", "direct"]).optional().default("warm"),
  language: z.enum(["en", "es"]).optional().default("en"),
  indicators: z.array(IndicatorInput).min(1).max(30),
});

export type Tone = "warm" | "direct";

// The numbers describe an area, not the people in it or the reasons behind them.
const TRACT_RULES = `These are averages and shares for a whole area. Don't say how any one person or family lives or feels, and don't say what caused a number.
Don't describe streets, buildings, businesses, groups or neighbors: none of that is in the numbers.`;


// FIPS state code → (name, abbr). Used to localize the AI story so it doesn't
// hardcode Connecticut when the user looked up a tract in another state.
const STATE_BY_FIPS: Record<string, { name: string; abbr: string }> = {
  "01": { name: "Alabama", abbr: "AL" }, "02": { name: "Alaska", abbr: "AK" },
  "04": { name: "Arizona", abbr: "AZ" }, "05": { name: "Arkansas", abbr: "AR" },
  "06": { name: "California", abbr: "CA" }, "08": { name: "Colorado", abbr: "CO" },
  "09": { name: "Connecticut", abbr: "CT" }, "10": { name: "Delaware", abbr: "DE" },
  "11": { name: "District of Columbia", abbr: "DC" }, "12": { name: "Florida", abbr: "FL" },
  "13": { name: "Georgia", abbr: "GA" }, "15": { name: "Hawaii", abbr: "HI" },
  "16": { name: "Idaho", abbr: "ID" }, "17": { name: "Illinois", abbr: "IL" },
  "18": { name: "Indiana", abbr: "IN" }, "19": { name: "Iowa", abbr: "IA" },
  "20": { name: "Kansas", abbr: "KS" }, "21": { name: "Kentucky", abbr: "KY" },
  "22": { name: "Louisiana", abbr: "LA" }, "23": { name: "Maine", abbr: "ME" },
  "24": { name: "Maryland", abbr: "MD" }, "25": { name: "Massachusetts", abbr: "MA" },
  "26": { name: "Michigan", abbr: "MI" }, "27": { name: "Minnesota", abbr: "MN" },
  "28": { name: "Mississippi", abbr: "MS" }, "29": { name: "Missouri", abbr: "MO" },
  "30": { name: "Montana", abbr: "MT" }, "31": { name: "Nebraska", abbr: "NE" },
  "32": { name: "Nevada", abbr: "NV" }, "33": { name: "New Hampshire", abbr: "NH" },
  "34": { name: "New Jersey", abbr: "NJ" }, "35": { name: "New Mexico", abbr: "NM" },
  "36": { name: "New York", abbr: "NY" }, "37": { name: "North Carolina", abbr: "NC" },
  "38": { name: "North Dakota", abbr: "ND" }, "39": { name: "Ohio", abbr: "OH" },
  "40": { name: "Oklahoma", abbr: "OK" }, "41": { name: "Oregon", abbr: "OR" },
  "42": { name: "Pennsylvania", abbr: "PA" }, "44": { name: "Rhode Island", abbr: "RI" },
  "45": { name: "South Carolina", abbr: "SC" }, "46": { name: "South Dakota", abbr: "SD" },
  "47": { name: "Tennessee", abbr: "TN" }, "48": { name: "Texas", abbr: "TX" },
  "49": { name: "Utah", abbr: "UT" }, "50": { name: "Vermont", abbr: "VT" },
  "51": { name: "Virginia", abbr: "VA" }, "53": { name: "Washington", abbr: "WA" },
  "54": { name: "West Virginia", abbr: "WV" }, "55": { name: "Wisconsin", abbr: "WI" },
  "56": { name: "Wyoming", abbr: "WY" }, "72": { name: "Puerto Rico", abbr: "PR" },
};

export const generateTractStory = createServerFn({ method: "POST" })
  .inputValidator((input) => Input.parse(input))
  .handler(async ({ data }) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return { story: null, error: "AI service is not configured." };
    }
    const { claimUse } = await import("@/lib/usage-limits.server");
    const limitError = await claimUse("tract_story");
    if (limitError) return { story: null, error: limitError };

    const stateInfo = data.stateFips ? STATE_BY_FIPS[data.stateFips] : undefined;
    const isCT = data.stateFips === "09" || !data.stateFips;

    const indicatorLines = data.indicators
      .map((i) => {
        // Comparisons in the indicator payload are always against Connecticut.
        // Only include them when the tract is actually in CT.
        const cmp = isCT && i.stateAverage ? ` (CT average: ${i.stateAverage.value}. Comparison: ${i.stateAverage.label})` : "";
        return `- ${i.label}: ${i.value} [${i.severity}]${cmp}${i.note ? ` — ${i.note}` : ""}`;
      })
      .join("\n");

    const placePhrase = isCT
      ? "Hartford, Connecticut"
      : stateInfo
        ? stateInfo.name
        : "this community";

    const toneLine = data.tone === "direct"
      ? `Tone: direct, plain, conversational. Talk like a neighbor at the kitchen table, not a report writer. Short sentences. Everyday words. No flourishes, no metaphors, no "paints a picture" or "tells a story of" phrasing.`
      : `Tone: warm and conversational, like you're talking with a neighbor. Short sentences, everyday words. Honest about hard stuff, but not dramatic. No flourishes, no metaphors, no "paints a picture" phrasing.`;

    const closingLine = data.tone === "direct"
      ? `End with one short paragraph — 2 or 3 sentences — naming the numbers that stand out most. No pep talk, and no advice.`
      : `End with one short paragraph — 2 or 3 sentences — naming the numbers that are clearly better or clearly worse than Connecticut. If there are none of one kind, leave that kind out and don't mention it. Keep it respectful, not preachy, and don't suggest what people should do.`;

    const languageLine =
      data.language === "es"
        ? `\nWrite the entire response in Spanish (es-US, plain everyday Hartford Spanish, like you'd talk to a neighbor). Keep proper nouns, program names, agency names, and place names in English (e.g. "Hartford", "Connecticut", "ACS"). Do not include English translations in parentheses.`
        : "";

    const systemPrompt = isCT
      ? `You are writing a short, down-to-earth summary for Hartford, Connecticut residents.
Write at a 6th-grade reading level. Short sentences. Plain words.
${toneLine}
${STORY_FACT_RULES}
${TRACT_RULES}
Skip hedge phrases like "according to the data." Just say what the numbers show.
Call a number higher, lower, better or worse than Connecticut only when its comparison says so. If the comparison says the gap is too small to be sure about, give both numbers and say they're too close to call.
A number that's too close to call is neither better nor worse. Never sum up all the numbers at once, such as "none are better" or "everything is worse," and don't say how many are better or worse.
Don't say how big a gap is: no "way higher," "double" or number of points.
The word in brackets is our own rating. Never mention it.
Third person. No "we," "us," or "our" — you're an outsider summarizing, not a neighbor.
Do NOT use fancy or literary phrasing ("paints a picture," "tells a story," "woven into," "the fabric of").
${closingLine}
Length: 3 short paragraphs, about 150-220 words total. Plain prose. No headings, no bullets.${languageLine}`
      : `You are writing a short, down-to-earth summary for residents of ${placePhrase}.
Write at a 6th-grade reading level. Short sentences. Plain words.
${toneLine}
${STORY_FACT_RULES}
${TRACT_RULES}
Skip hedge phrases like "according to the data." Just say what the numbers show.
Do NOT mention Connecticut, Hartford, or any CT-specific comparisons — this tract is not in Connecticut.
No statewide comparisons are provided, so describe the numbers on their own terms.
Third person. No "we," "us," or "our" — you're an outsider summarizing, not a neighbor.
Do NOT use fancy or literary phrasing ("paints a picture," "tells a story," "woven into," "the fabric of").
${closingLine}
Length: 3 short paragraphs, about 150-220 words total. Plain prose. No headings, no bullets.${languageLine}`;

    const userPrompt = `${data.neighborhood}${isCT ? ", Hartford, CT" : stateInfo ? `, ${stateInfo.name}` : ""}.

Survey estimates from the U.S. Census Bureau's American Community Survey:
${indicatorLines}

Write the story of this neighborhood based only on these indicators.`;


    try {
      const res = await fetch(GEMINI_CHAT_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: GEMINI_MODEL,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
      });

      if (res.status === 429) {
        return { story: null, error: "Too many requests right now — please try again in a moment." };
      }
      if (res.status === 402) {
        return { story: null, error: "AI credits depleted. Please contact the site administrator." };
      }
      if (!res.ok) {
        const text = await res.text();
        console.error("Gemini API error", res.status, text);
        return { story: null, error: `AI service error (${res.status}).` };
      }

      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const story = json.choices?.[0]?.message?.content?.trim() ?? null;
      if (!story) return { story: null, error: "AI returned an empty response." };
      return { story, error: null };
    } catch (err) {
      console.error("generateTractStory failed", err);
      return { story: null, error: "AI service is currently unavailable." };
    }
  });
