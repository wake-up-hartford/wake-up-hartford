import { CheckCircle2, Circle, Phone } from "lucide-react";
import { NewPageIcon } from "@/components/NewPageIcon";
import { getResource } from "@/lib/ct-resources";
import { fireConfetti } from "@/lib/confetti";
import { translator, type Lang } from "@/lib/spanish";
import type { PlanResource, StepRow } from "@/lib/plan-types";

type Props = {
  lang?: Lang;
  step: StepRow;
  onToggle: (stepId: string, done: boolean) => void;
};

// The server resolves each step's resource (getPlan). If it didn't, fall back
// to our own list so older callers still show something.
function stepResource(step: StepRow): PlanResource | null {
  if (step.resource !== undefined) return step.resource;
  const r = getResource(step.resource_id);
  if (!r) return null;
  return {
    id: r.id,
    source: "local",
    name: r.name,
    organization: null,
    phone: r.phone && r.phone !== "n/a" ? r.phone : null,
    website: r.url || null,
    detailsUrl: null,
    address: r.town || null,
    hours: r.hours || null,
    notes: r.eligibility_notes || null,
    outdated: false,
  };
}

export function StepItem({ lang = "en", step, onToggle }: Props) {
  const t = translator(lang);
  const r = stepResource(step);
  const isDone = !!step.completed_at;
  const where = r ? [r.address, r.hours].filter(Boolean).join(" · ") : "";
  return (
    <li className="rounded-xl border border-border/70 bg-step-surface p-3">
      <button
        onClick={(e) => {
          const willComplete = !isDone;
          onToggle(step.id, willComplete);
          if (willComplete) fireConfetti(e.currentTarget);
        }}
        className="flex w-full items-start gap-3 text-left"
      >
        {isDone ? (
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
        ) : (
          <Circle className="mt-0.5 h-5 w-5 shrink-0 text-step-surface-muted" />
        )}
        <div className="flex-1">
          <p className={`text-[14px] font-semibold ${isDone ? "text-step-surface-muted line-through" : "text-step-surface-foreground"}`}>
            {step.title}
          </p>
          {step.detail && (
            <p className="mt-1 text-[13px] leading-relaxed text-step-surface-foreground/90">{step.detail}</p>
          )}
          <span className="mt-1 inline-block rounded-full bg-pill px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-pill-foreground">
            {t(step.domain)}
          </span>
        </div>
      </button>
      {r && (
        <div className="mt-3 rounded-lg border border-dashed border-border bg-step-resource p-3">
          <p className="text-[13px] font-semibold text-step-resource-foreground">{r.name}</p>
          {r.organization && <p className="text-[12px] text-step-resource-muted">{r.organization}</p>}
          {r.notes && <p className="text-[12px] text-step-resource-muted">{r.notes}</p>}
          <div className="mt-2 flex flex-wrap gap-3 text-[12px]">
            {r.phone && (
              <a href={`tel:${r.phone.replace(/[^\d]/g, "")}`} className="inline-flex items-center gap-1 font-semibold text-pink-deep">
                <Phone className="h-3.5 w-3.5" aria-hidden /> {t("Call {phone}", { phone: r.phone })}
              </a>
            )}
            {r.website && (
              <a href={r.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary-deep">
                {t("Visit their website")} <NewPageIcon />
              </a>
            )}
            {r.detailsUrl && (
              <a href={r.detailsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary-deep">
                Details on Hartford Navigator <NewPageIcon />
              </a>
            )}
          </div>
          {where && <p className="mt-1 text-[11px] text-step-resource-muted">{where}</p>}
        </div>
      )}
    </li>
  );
}
