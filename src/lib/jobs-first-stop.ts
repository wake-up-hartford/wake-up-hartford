// Capital Workforce Partners is the go-to place for jobs and job training in
// the Hartford area, so it always comes first: at the top of Find Help's jobs
// listings, and ahead of other job programs in Your Life plans.
//
// The listing itself comes from Hartford Navigator. It's matched by its exact
// name, so Capital Workforce Partners' individual programs aren't pinned too.
// Pure code: no database, so it can be tested on its own.

export function isJobsFirstStop(listing: { name: string }): boolean {
  return listing.name.trim().toLowerCase() === "capital workforce partners";
}

type Step = { domain: string; title: string; detail: string; resource_id?: string | null; est_time_minutes?: number };
type Week = { week: number; steps: Step[] };

function defaultStep(ref: string, spanish: boolean): Step {
  return {
    domain: "income",
    title: spanish ? "Comunícate con Capital Workforce Partners" : "Contact Capital Workforce Partners",
    detail: spanish
      ? "Empieza aquí para buscar trabajo o capacitación. Pregunta qué ayuda y qué programas hay para ti ahora."
      : "Start here for a job or job training. Ask what help and which programs are open to you right now.",
    resource_id: ref,
    est_time_minutes: 30,
  };
}

/**
 * Makes sure Capital Workforce Partners is the first job program in a plan.
 * The plan writer is asked to do this, but it's an AI, so this checks.
 * If another job program comes first, the Capital Workforce Partners step moves
 * ahead of it (or is added). If there's no job program, it's added to week 1.
 */
export function putJobsFirstStopFirst<W extends Week>(
  weeks: W[],
  opts: { ref: string; jobRefs: Set<string>; spanish: boolean },
): W[] {
  const refOf = (s: Step) => s.resource_id?.trim().toLowerCase() ?? "";
  const isFirstStop = (s: Step) => refOf(s) === opts.ref;
  const out = weeks.map((w) => ({ ...w, steps: [...w.steps] })).sort((a, b) => a.week - b.week);
  if (out.length === 0) return out;

  const target = out
    .flatMap((w) => w.steps.map((step) => ({ w, step })))
    .find(({ step }) => isFirstStop(step) || opts.jobRefs.has(refOf(step)));
  if (target && isFirstStop(target.step)) return out;

  if (!target) {
    out[0].steps.push(defaultStep(opts.ref, opts.spanish));
    return out;
  }

  // Reuse the step the plan already has, unless that would leave a week empty.
  let step = defaultStep(opts.ref, opts.spanish);
  for (const w of out) {
    const i = w.steps.findIndex(isFirstStop);
    if (i >= 0 && w.steps.length > 1) {
      [step] = w.steps.splice(i, 1);
      break;
    }
  }
  target.w.steps.splice(target.w.steps.indexOf(target.step), 0, step);
  return out;
}
