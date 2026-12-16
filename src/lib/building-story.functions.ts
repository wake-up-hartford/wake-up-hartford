import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { GEMINI_CHAT_URL, GEMINI_MODEL } from "@/lib/gemini";


// Generous size limits (well above what the app sends) keep anyone from
// sending the AI long text of their own.
const count = z.number().int().min(0).max(100_000);
const Input = z.object({
  address: z.string().max(300),
  neighborhood: z.string().max(200).optional().nullable(),
  yearBuilt: z.number().int().min(1600).max(2100).optional().nullable(),
  units: z.number().int().min(0).max(10_000).optional().nullable(),
  landlord: z.string().max(400).optional().nullable(),
  language: z.enum(["en", "es"]).optional().default("en"),
  building: z.object({
    openCodeViolations: count,
    closedCodeViolations12mo: count,
    recentViolations: z.array(z.string().max(1000)).max(10),
    complaints311_12mo: count,
    topComplaintCategory: z.string().max(300).optional().nullable(),
    sameProperty: z.array(z.string().max(300)).max(10).optional(),
  }),
  landlordPortfolio: z.object({
    propertiesInHartford: count,
    totalOpenCodeViolations: count,
    totalComplaints311_12mo: count,
  }).optional().nullable(),
});

export const generateBuildingStory = createServerFn({ method: "POST" })
  .inputValidator((input) => Input.parse(input))
  .handler(async ({ data }) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return { story: null, error: "AI service is not configured." };
    const { claimUse } = await import("@/lib/usage-limits.server");
    const limitError = await claimUse("building_story");
    if (limitError) return { story: null, error: limitError };

    const b = data.building;
    const p = data.landlordPortfolio;
    const others = b.sameProperty?.length
      ? `\n- The city also files records for this same property under: ${b.sameProperty.join("; ")}`
      : "";
    const facts = `
Building: ${data.address}
Neighborhood: ${data.neighborhood ?? "not available"}
Year built: ${data.yearBuilt ?? "not available"}
Units: ${data.units ?? "not available"}
Landlord/owner: ${data.landlord ?? "not on record"}

This building:
- Open code violations: ${b.openCodeViolations} (${b.closedCodeViolations12mo} closed in last 12 months)
- Recent violations: ${b.recentViolations.join("; ") || "none listed"}
- 311 complaints (last 12 months): ${b.complaints311_12mo}${b.topComplaintCategory ? ` (top category: ${b.topComplaintCategory})` : ""}${others}

${p ? `Same owner's full Hartford portfolio:
- ${p.propertiesInHartford} buildings
- ${p.totalOpenCodeViolations} open code violations across all buildings
- ${p.totalComplaints311_12mo} 311 complaints in last 12 months` : "No owner portfolio data available."}
`.trim();

    const languageLine =
      data.language === "es"
        ? `\nWrite the entire response in Spanish (es-US, plain Hartford community Spanish, accessible and warm). Keep proper nouns, addresses, agency names, and place names (e.g. "Hartford", "311") in English. Do not include English translations in parentheses.`
        : "";

    const systemPrompt = `You are writing a short, down-to-earth summary for Hartford, Connecticut tenants and neighbors.
Write at a 6th-grade reading level. Short sentences. Plain, everyday words — like talking with a neighbor, not writing a report.
Ground every claim in the numbers provided — never invent facts, history, names, or place details.
If the numbers are zero, say nothing is on record. Never say the building is safe, well kept or problem-free: people may not have reported problems.
If records are filed under another address at the same property, say so.
Say what the records show, what tenants likely deal with day to day, and how it stacks up against the owner's other buildings.
Third person. No "we," "us," or "our" — you're an outsider summarizing, not a tenant.
Do NOT use fancy or literary phrasing ("paints a picture," "tells a story," "woven into," "the fabric of"). Skip hedges like "according to the data."
Length: 2 short paragraphs, about 90-140 words total. Plain prose, no headings, no bullets. Cut anything not essential.${languageLine}`;

    try {
      const res = await fetch(GEMINI_CHAT_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: GEMINI_MODEL,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: `${facts}\n\nWrite the story of this building based only on these records.` },
          ],
        }),
      });

      if (res.status === 429) return { story: null, error: "Too many requests — please try again in a moment." };
      if (res.status === 402) return { story: null, error: "AI credits depleted. Please contact the site administrator." };
      if (!res.ok) {
        console.error("Gemini API error", res.status, await res.text());
        return { story: null, error: `AI service error (${res.status}).` };
      }

      const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const story = json.choices?.[0]?.message?.content?.trim() ?? null;
      if (!story) return { story: null, error: "AI returned an empty response." };
      return { story, error: null };
    } catch (err) {
      console.error("generateBuildingStory failed", err);
      return { story: null, error: "AI service is currently unavailable." };
    }
  });
