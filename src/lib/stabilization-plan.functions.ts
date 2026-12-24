import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { FIXED_RESOURCES, type FixedResource } from "@/data/fixed-resources";
import { GEMINI_CHAT_URL, GEMINI_MODEL } from "@/lib/gemini";
import { TOO_MANY_REQUESTS_MESSAGE } from "@/lib/plain-error";
import { getNavigatorFreshness, pickNavigatorForPlan, resolvePlanResources } from "@/lib/navigator-resources";
import { NEEDS, needsFromAnswers } from "@/lib/plan-needs";
import { CRISIS_IDS, planCrisisFlags } from "@/lib/crisis-help";
import { isJobsFirstStop, putJobsFirstStopFirst } from "@/lib/jobs-first-stop";

const DOMAIN_KEYS = [
  "housing",
  "food",
  "health",
  "income",
  "debt",
  "legal",
  "safety",
  "support",
] as const;

const ScoreSchema = z.object({
  scores: z
    .record(z.string().max(40), z.enum(["high", "moderate", "stable"]))
    .refine((s) => Object.keys(s).length <= 20, "Too many survey areas"),
  priorities: z.array(z.string().max(60)).max(20).default([]),
  // Areas they didn't pick on the Your Life survey, so we never asked about them.
  skipped: z.array(z.string().max(40)).max(20).default([]),
});

const FollowupSchema = z.object({
  // No longer asked on Your Life; kept so older clients still work.
  adults: z.number().int().min(1).max(20).optional(),
  children: z.number().int().min(0).max(20).optional(),
  hoursPerWeek: z.number().int().min(1).max(40).optional(),
  transport: z.enum(["car", "bus", "walking", "none"]).default("bus"),
  language: z.string().max(10).default("en"),
  benefits: z.array(z.string().max(80)).max(20).default([]),
  worry: z.string().max(280).default(""),
  county: z.string().max(80).default("Hartford"),
});

// The answers they picked, by question. Used to pick resources and shown to
// the plan writer; not saved.
const AnswersSchema = z
  .array(z.object({ question: z.string().max(200), answers: z.array(z.string().max(200)).max(10) }))
  .max(40)
  .default([]);

const Input = z.object({
  survey: ScoreSchema,
  followup: FollowupSchema,
  answers: AnswersSchema,
  // Crisis help their answers call for. Added to the plan whatever the AI writes.
  crisis: z.array(z.enum(CRISIS_IDS)).max(10).default([]),
  tractFips: z.string().max(20).optional(),
});

const PlanStep = z.object({
  domain: z.string(),
  title: z.string(),
  detail: z.string().optional().default(""),
  resource_id: z.string().nullable().optional(),
  est_time_minutes: z.number().int().min(1).max(600).optional(),
});

const PlanWeek = z.object({
  week: z.number().int().min(1).max(8),
  focus: z.string().optional().default(""),
  steps: z.array(PlanStep).min(1).max(10),
});

const PlanShape = z.object({
  priority_summary: z.string(),
  crisis_flags: z.array(z.object({ note: z.string(), hotline: z.string() })).catch([]),
  weeks: z.array(PlanWeek).min(1).max(8),
});

function needsAttention(survey: z.infer<typeof ScoreSchema>): string[] {
  return DOMAIN_KEYS.filter((k) => survey.scores[k] === "high" || survey.scores[k] === "moderate");
}

// Our fixed list (statewide hotlines, Access Health CT, lawyer referral,
// Hartford 311, the NAACP): the ones for every plan plus those matching the
// person's red and yellow areas. Offered whether or not Navigator is current.
function pickFixedResources(reds: string[]): FixedResource[] {
  const want = new Set(reds);
  return FIXED_RESOURCES.filter((r) =>
    r.planDomains.some((d) => d === "general" || want.has(d)),
  );
}

const SYSTEM_PROMPT = `You are a trauma-informed community navigator helping a Connecticut resident build a realistic 30-day stabilization plan. Write at a 6th-grade reading level. Be warm, never preachy, never shame. Use "you can" not "you must". Never promise outcomes. If the user reports a crisis (eviction in <7 days, no food today, domestic violence, suicide risk), put it in crisis_flags with the right hotline at the top.

Plan structure rules:
- 4 weeks. Week 1 = most urgent / quickest wins. Week 4 = longer-term setup.
- Each week 2–4 steps, small enough for someone with a few hours a week to give.
- Every step MUST set resource_id to a "ref" from the provided RESOURCES list (like "r7"), OR null if it's a personal task (e.g. "gather your documents"). NEVER invent refs, resources or phone numbers.
- Prefer Hartford resources for Hartford residents. Use a resource's "about" and "eligibility" to make sure it fits the person.
- Respect transportation: don't send someone with no car to an in-person office across the state.
- Respect language: prefer resources matching the user's language. If LANGUAGE is "es", write priority_summary, crisis notes and every focus, title and detail in plain Spanish. Never guess whether the person is a man or a woman: write "no tienes que hacerlo sin ayuda", not "no estás sola", and "cuando sea seguro", not "cuando te sientas segura".
- Don't write a program's phone number in a title or detail. The plan shows it next to the step. Short numbers people dial, like 2-1-1, 988 and 911, are fine.
- Don't suggest benefits the user already has.
- Cover the user's red/yellow domains first.
- A resource's "fits" lists the person's specific needs it serves. Prefer resources that fit what they told you over general ones.
- If the person needs a job, steadier income or training and Capital Workforce Partners is in RESOURCES, make it the first job or training step, before any other job program.`;

export const generateStabilizationPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("AI service is not configured.");
    const { claimPlanUse, returnUse } = await import("@/lib/usage-limits.server");
    const use = await claimPlanUse(userId);
    if (use.error !== null) throw new Error(use.error);

    // Hartford County residents get Hartford Navigator's listings while our
    // weekly copy is current. Everyone gets the matching fixed resources.
    const reds = needsAttention(data.survey);
    const needs = needsFromAnswers(data.answers.flatMap((a) => a.answers));
    if (data.followup.transport === "none") {
      const ride = NEEDS.find((n) => n.id === "transportation");
      if (ride && !needs.includes(ride)) needs.push(ride);
    }
    const isHartford = data.followup.county.toLowerCase().includes("hartford");
    const local = pickFixedResources(reds);
    const fixedNames = new Set(local.map((r) => r.name.toLowerCase()));
    const navigator = (
      isHartford && (await getNavigatorFreshness()).fresh
        ? await pickNavigatorForPlan(reds, needs, { spanish: data.followup.language === "es" })
        : []
    ).filter((r) => !fixedNames.has(r.name.toLowerCase()));

    // The AI sees short refs ("r1", "r2", ...) instead of real ids, and only
    // refs from this list are saved, so it can't attach a made-up resource.
    const idByRef = new Map<string, string>();
    const resourceList: Record<string, unknown>[] = [];
    const addRef = (id: string, entry: Record<string, unknown>) => {
      const ref = `r${idByRef.size + 1}`;
      idByRef.set(ref, id);
      resourceList.push({ ref, ...entry });
      return ref;
    };
    for (const r of local) {
      addRef(r.id, {
        name: r.name,
        domain: r.planDomains.join(", "),
        about: r.description,
        phone: r.phone ?? undefined,
        town: r.area,
        languages: r.languages,
        eligibility: r.eligibility,
      });
    }
    const jobsNeed = needs.find((n) => n.id === "jobs");
    const jobRefs = new Set<string>();
    let jobsFirstRef: string | null = null;
    for (const r of navigator) {
      const ref = addRef(r.id, {
        name: r.name,
        organization: r.organization ?? undefined,
        domain: r.domains.join(", "),
        fits: r.fits.length ? r.fits.join("; ") : undefined,
        about: r.about ?? undefined,
        phone: r.phone ?? undefined,
        town: r.city ?? undefined,
        languages: r.languages.length ? r.languages : undefined,
        eligibility: r.eligibility ?? undefined,
        cost: r.cost ?? undefined,
      });
      if (jobsNeed && r.fits.includes(jobsNeed.label)) {
        jobRefs.add(ref);
        if (isJobsFirstStop(r)) jobsFirstRef = ref;
      }
    }
    const toResourceId = (ref: string | null | undefined) =>
      ref ? (idByRef.get(ref.trim().toLowerCase()) ?? null) : null;

    const userPrompt = `SURVEY RESULTS (per domain): ${JSON.stringify(data.survey.scores)}
AREAS NOT ASKED ABOUT (they didn't pick these, so don't call them stable or plan steps for them): ${data.survey.skipped.join(", ") || "(none)"}
USER STATED PRIORITIES: ${data.survey.priorities.join("; ") || "(none stated)"}
WHAT THEY TOLD US:
${data.answers.map((a) => `- ${a.question} ${a.answers.join("; ")}`).join("\n") || "(not available)"}
SPECIFIC NEEDS: ${needs.map((n) => n.label).join("; ") || "(none found)"}
${data.followup.adults !== undefined ? `HOUSEHOLD: ${data.followup.adults} adult(s), ${data.followup.children ?? 0} child(ren)\n` : ""}${data.followup.hoursPerWeek !== undefined ? `HOURS PER WEEK AVAILABLE: ${data.followup.hoursPerWeek}\n` : ""}TRANSPORTATION: ${data.followup.transport}
LANGUAGE: ${data.followup.language}
${data.followup.benefits.length ? `ALREADY ENROLLED: ${data.followup.benefits.join(", ")}\n` : ""}BIGGEST WORRY: ${data.followup.worry || "(not stated)"}
COUNTY: ${data.followup.county}

RESOURCES (set resource_id ONLY to a "ref" from this list):
${JSON.stringify(resourceList, null, 2)}

Generate the 30-day plan as JSON matching this shape:
{
  "priority_summary": "3-4 plain sentences",
  "crisis_flags": [{"note": "...", "hotline": "..."}],
  "weeks": [
    {"week": 1, "focus": "...", "steps": [{"domain": "housing", "title": "...", "detail": "...", "resource_id": "r3", "est_time_minutes": 45}]},
    {"week": 2, ...},
    {"week": 3, ...},
    {"week": 4, ...}
  ]
}
Return ONLY valid JSON, no markdown.`;

    const aiRes = await fetch(GEMINI_CHAT_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(40_000),
      body: JSON.stringify({
        model: GEMINI_MODEL,
        // The default setting took 13 to 30 seconds. "low" takes about 10, and
        // its plans were as good in side-by-side tests (December 2026).
        reasoning_effort: "low",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!aiRes.ok) {
      const txt = await aiRes.text();
      console.error("Gemini API error", aiRes.status, txt);
      await returnUse(use.useId);
      if (aiRes.status === 429) throw new Error(TOO_MANY_REQUESTS_MESSAGE);
      if (aiRes.status === 402) throw new Error("AI credits exhausted — contact the site admin.");
      throw new Error("Couldn't generate plan. Please try again.");
    }
    const aiJson = await aiRes.json();
    const raw = aiJson?.choices?.[0]?.message?.content;
    if (!raw) throw new Error("AI returned an empty plan.");

    let parsed: z.infer<typeof PlanShape>;
    try {
      parsed = PlanShape.parse(JSON.parse(raw));
    } catch (e) {
      // Never log the plan or the error's text: both can repeat what the person told us.
      const where = e instanceof z.ZodError ? e.issues.slice(0, 5).map((i) => i.path.join(".")) : "not valid JSON";
      console.error("Plan parse failed", where, `${String(raw).length} characters`);
      throw new Error("AI returned an invalid plan. Try again.");
    }
    const language = data.followup.language === "es" ? "es" : "en";
    parsed.crisis_flags = planCrisisFlags(
      data.crisis,
      parsed.crisis_flags,
      [...local, ...navigator].flatMap((r) => r.phone ?? []),
      language,
    );
    if (jobsFirstRef) {
      parsed.weeks = putJobsFirstStopFirst(parsed.weeks, {
        ref: jobsFirstRef,
        jobRefs,
        spanish: data.followup.language === "es",
      });
    }

    // Save intake
    const { data: intake, error: intakeErr } = await supabase
      .from("intake_responses")
      .insert({
        user_id: userId,
        survey_scores: data.survey,
        followup: data.followup,
        tract_fips: data.tractFips ?? null,
      })
      .select("id")
      .single();
    if (intakeErr || !intake) throw new Error("Couldn't save your responses.");

    // Save plan
    const { data: plan, error: planErr } = await supabase
      .from("stabilization_plans")
      .insert({
        user_id: userId,
        intake_id: intake.id,
        plan: { ...parsed, language },
      })
      .select("id")
      .single();
    if (planErr || !plan) throw new Error("Couldn't save your plan.");

    // Save steps (denormalized for fast checkboxes)
    const stepRows = parsed.weeks.flatMap((w) =>
      w.steps.map((s, i) => ({
        plan_id: plan.id,
        user_id: userId,
        week: w.week,
        domain: s.domain,
        title: s.title,
        detail: s.detail ?? null,
        resource_id: toResourceId(s.resource_id),
        step_order: i,
      })),
    );
    if (stepRows.length > 0) {
      const { error: stepsErr } = await supabase.from("plan_steps").insert(stepRows);
      if (stepsErr) console.error("Step insert failed", stepsErr);
    }

    return { planId: plan.id };
  });

export const getPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ planId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: plan, error } = await supabase
      .from("stabilization_plans")
      .select("id, plan, generated_at, status")
      .eq("id", data.planId)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!plan) return { plan: null, steps: [] };

    const { data: steps } = await supabase
      .from("plan_steps")
      .select("id, week, domain, title, detail, resource_id, step_order, completed_at")
      .eq("plan_id", data.planId)
      .eq("user_id", userId)
      .order("week")
      .order("step_order");

    // Attach each step's resource, ready to show. Navigator listings are read
    // on the server because they aren't open to the public API.
    const resolved = await resolvePlanResources((steps ?? []).map((s) => s.resource_id));
    return {
      plan,
      steps: (steps ?? []).map((s) => ({
        ...s,
        resource: s.resource_id ? (resolved.get(s.resource_id) ?? null) : null,
      })),
    };
  });

export const toggleStep = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ stepId: z.string().uuid(), done: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("plan_steps")
      .update({ completed_at: data.done ? new Date().toISOString() : null })
      .eq("id", data.stepId)
      .eq("user_id", userId);
    if (error) throw new Error("Couldn't update step.");
    return { ok: true };
  });

export const deletePlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ planId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error: stepsErr } = await supabase
      .from("plan_steps")
      .delete()
      .eq("plan_id", data.planId)
      .eq("user_id", userId);
    if (stepsErr) throw new Error("Couldn't delete plan steps.");
    const { error } = await supabase
      .from("stabilization_plans")
      .delete()
      .eq("id", data.planId)
      .eq("user_id", userId);
    if (error) throw new Error("Couldn't delete plan.");
    return { ok: true };
  });

// When a visitor creates a plan as a guest (anonymous session) and then signs
// into an existing account, the plan stays attached to the anonymous user and
// becomes unreachable. This moves those rows onto the signed-in account.
//
// The caller must prove they held the guest session by sending the guest's
// own access token. A guest user id alone isn't enough: anyone who learned
// the id, or the next person on a shared computer, could otherwise claim
// someone else's plan and Life survey answers.
export const claimGuestPlans = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ guestAccessToken: z.string().min(1).max(4096) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Supabase checks the token's signature, expiry and session, and returns
    // the user it belongs to. Only that guest's rows can move.
    const { data: guest, error: guestErr } = await supabaseAdmin.auth.getUser(data.guestAccessToken);
    if (guestErr || !guest?.user?.is_anonymous) return { ok: true, moved: 0 };
    const guestUserId = guest.user.id;
    if (guestUserId === userId) return { ok: true, moved: 0 };

    const { data: moved, error } = await supabaseAdmin
      .from("stabilization_plans")
      .update({ user_id: userId })
      .eq("user_id", guestUserId)
      .select("id");
    if (error) throw new Error("Couldn't move your guest plan.");

    await supabaseAdmin.from("plan_steps").update({ user_id: userId }).eq("user_id", guestUserId);
    await supabaseAdmin.from("intake_responses").update({ user_id: userId }).eq("user_id", guestUserId);
    await supabaseAdmin.from("app_usage_survey_responses").update({ user_id: userId }).eq("user_id", guestUserId);

    return { ok: true, moved: moved?.length ?? 0 };
  });

export const listMyPlans = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("stabilization_plans")
      .select("id, generated_at, status, plan")
      .eq("user_id", userId)
      .order("generated_at", { ascending: false });
    if (error) throw new Error("Couldn't load plans.");

    const planIds = (data ?? []).map((p) => p.id);
    const { data: stepsData } = planIds.length
      ? await supabase
          .from("plan_steps")
          .select("plan_id, week, completed_at")
          .in("plan_id", planIds)
      : { data: [] as { plan_id: string; week: number; completed_at: string | null }[] };

    const stepsByPlan = new Map<string, { week: number; completed_at: string | null }[]>();
    for (const s of stepsData ?? []) {
      const arr = stepsByPlan.get(s.plan_id) ?? [];
      arr.push({ week: s.week, completed_at: s.completed_at });
      stepsByPlan.set(s.plan_id, arr);
    }

    return {
      plans: (data ?? []).map((p) => {
        const plan = p.plan as {
          priority_summary?: string;
          weeks?: { week?: number; steps?: { domain?: string }[] }[];
        };
        const domains: string[] = [];
        for (const w of plan?.weeks ?? []) {
          for (const s of w?.steps ?? []) {
            const d = s?.domain;
            if (d && !domains.includes(d)) domains.push(d);
            if (domains.length >= 3) break;
          }
          if (domains.length >= 3) break;
        }

        const planSteps = stepsByPlan.get(p.id) ?? [];
        const totalSteps = planSteps.length;
        const doneSteps = planSteps.filter((s) => s.completed_at).length;
        const totalWeeks = plan?.weeks?.length ?? 0;

        const weekNums = Array.from(new Set(planSteps.map((s) => s.week))).sort((a, b) => a - b);
        let currentWeek = totalWeeks;
        for (const w of weekNums) {
          const wsteps = planSteps.filter((s) => s.week === w);
          if (wsteps.some((s) => !s.completed_at)) {
            currentWeek = w;
            break;
          }
        }

        return {
          id: p.id,
          generated_at: p.generated_at,
          status: p.status,
          summary: plan?.priority_summary ?? "",
          priority_domains: domains,
          totalSteps,
          doneSteps,
          totalWeeks,
          currentWeek,
        };
      }),
    };
  });
