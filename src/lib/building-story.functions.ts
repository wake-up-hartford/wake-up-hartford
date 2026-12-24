import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { GEMINI_CHAT_URL, GEMINI_MODEL } from "@/lib/gemini";
import { STORY_FACT_RULES } from "@/lib/story-rules";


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
    otherOpenCases: count,
    closedCases12mo: count,
    noViolationCases12mo: count,
    recentCases: z.array(z.string().max(1000)).max(10),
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
- Open code violations: ${b.openCodeViolations}
- Other open code cases, where the city hasn't confirmed a violation: ${b.otherOpenCases}
- Code cases closed in the last 12 months, for any reason: ${b.closedCases12mo}${b.noViolationCases12mo ? ` (the city found no violation in ${b.noViolationCases12mo} of them)` : ""}
- Newest code cases: ${b.recentCases.join("; ") || "none on record"}
- 311 complaints (last 12 months): ${b.complaints311_12mo}${b.topComplaintCategory ? ` (top category: ${b.topComplaintCategory})` : ""}${others}

${p ? `Same owner's full Hartford portfolio:
- ${p.propertiesInHartford === 1 ? "This is the only property under this owner's exact name" : `${p.propertiesInHartford} properties, counting this one`}
- ${p.totalOpenCodeViolations} open code violations across all of them
- ${p.totalComplaints311_12mo} 311 complaints across all of them in the last 12 months` : "Owner's other Hartford properties: unknown. Write nothing about them, and never say there are none."}
`.trim();

    const languageLine =
      data.language === "es"
        ? `\nWrite the entire response in Spanish (es-US, plain Hartford community Spanish, accessible and warm). Keep proper nouns, addresses, agency names, and place names (e.g. "Hartford", "311") in English. Do not include English translations in parentheses. Never guess whether an owner is a man or a woman: repeat the owner's name instead of writing "el dueño", "la dueña" or "los dueños", and write "pertenece a" for who owns it. For zero, use natural Spanish such as "no tiene violaciones" or "sin quejas", never "con no violaciones". Write dates in Spanish ("3 de septiembre de 2026"), always as the day the case opened ("un caso abierto el 3 de septiembre de 2026").`
        : "";

    const systemPrompt = `You are writing a short, down-to-earth summary for Hartford, Connecticut tenants and neighbors.
Write at a 6th-grade reading level. Short sentences. Plain, everyday words — like talking with a neighbor, not writing a report.
${STORY_FACT_RULES}
If a number is zero, write "no", not "0" ("no open code violations on record"). Never say the building is safe, well kept or problem-free: people may not have reported problems.
Cover what the records show for this building, then the owner's other Hartford properties. If the facts say this is the owner's only property, say that in one sentence and stop.
If records are filed under another address at the same property, say so.
The owner is a real person or company. Use the owner's name or "the owner". Never use he, she, his or her, and never judge the owner or say why a problem happened.
Change names and addresses typed in all capitals to regular ones ("JANE DOE" becomes "Jane Doe", "12 ELM ST" becomes "12 Elm St"), but keep LLC, LP, CT and similar, and keep the words in the order given, even if a name looks backwards ("DOE MARIA" becomes "Doe Maria", never "Maria Doe").
A code case is not always a violation. Say the city found a violation only for a case whose result says so, such as "In Violation", "Notice of violation issued", "Citation Issued" or "Violation Corrected". "No Violation" means the city found none. "No Access" means the city closed the case without getting in. "Pending" means the case is still being looked into. "Order issued" on a vacate or placard case means the city ordered people to leave or marked the building unsafe, even if the case itself is closed; say it that way, not "an order was issued". The date on a case is the day it opened, not the day the city acted or closed it. Don't link a case in the list to the closed-case total. Keep the totals apart as labeled: never add other open cases or closed cases to the violations.
A 311 complaint is what someone reported, not proof of a problem.
Case names are short city labels. Say only what the label plainly means, and leave out department codes such as HCE or BRT.
Never say what tenants live with, how they feel, whether anyone inspected, whether repairs were made, or that a place is unsafe, unless a record above says it.
Third person. No "we," "us," or "our" — you're an outsider summarizing, not a tenant.
Do NOT use fancy or literary phrasing ("paints a picture," "tells a story," "woven into," "the fabric of"). Skip hedges like "according to the data."
Length: 1 or 2 short paragraphs, 50-130 words total. If there's little on record, keep it short instead of filling space. Plain prose, no headings, no bullets. Cut anything not essential.${languageLine}`;

    try {
      const res = await fetch(GEMINI_CHAT_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(25_000), // then show Try again
        body: JSON.stringify({
          model: GEMINI_MODEL,
          // The default setting thinks for 15 to 50 seconds before writing
          // these few sentences. "low" takes about 3 and costs far less.
          reasoning_effort: "low",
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
