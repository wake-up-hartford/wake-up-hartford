import { Calendar, ChevronDown } from "lucide-react";
import { StepItem } from "./StepItem";
import { DueDateEditor } from "./DueDateEditor";
import { dateLocale, translator, type Lang } from "@/lib/spanish";
import type { StepRow } from "@/lib/plan-types";

type Props = {
  lang?: Lang;
  week: number;
  focus?: string;
  steps: StepRow[];
  dueDate: Date | null;
  isCustom: boolean;
  isCollapsed: boolean;
  isEditing: boolean;
  onToggleCollapse: (week: number) => void;
  onStartEdit: (week: number) => void;
  onCloseEdit: () => void;
  onChangeDueDate: (week: number, isoDate: string | null) => void;
  onToggleStep: (stepId: string, done: boolean) => void;
};

export function WeekCard({
  lang = "en",
  week,
  focus,
  steps,
  dueDate,
  isCustom,
  isCollapsed,
  isEditing,
  onToggleCollapse,
  onStartEdit,
  onCloseEdit,
  onChangeDueDate,
  onToggleStep,
}: Props) {
  const t = translator(lang);
  const dueIsoForInput = dueDate
    ? `${dueDate.getFullYear()}-${String(dueDate.getMonth() + 1).padStart(2, "0")}-${String(dueDate.getDate()).padStart(2, "0")}`
    : "";
  const weekDone = steps.filter((s) => s.completed_at).length;
  const weekTotal = steps.length;

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      {/* Two separate buttons: the heading shows or hides the week, and the
          due date chip below it edits the date. A button inside a button
          confuses screen readers and isn't valid HTML. */}
      <h2 className="mb-1">
        <button
          type="button"
          onClick={() => onToggleCollapse(week)}
          aria-expanded={!isCollapsed}
          className="flex w-full flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-left"
        >
          <span className="flex items-center gap-2">
            <span className="font-display text-xl text-card-foreground">{t("Week {week}", { week })}</span>
            {weekTotal > 0 && (
              <span className="text-[11px] font-semibold text-card-foreground/75">
                {t("{done}/{total} done", { done: weekDone, total: weekTotal })}
              </span>
            )}
          </span>
          <span className="flex items-center gap-2">
            {focus && <span className="font-display text-[17px] font-normal leading-tight text-card-foreground">{focus}</span>}
            <span className="text-[12px] font-medium text-card-foreground/75">
              {isCollapsed ? t("Show") : t("Hide")}
            </span>
            <ChevronDown className={`h-4 w-4 shrink-0 text-card-foreground/75 transition-transform ${isCollapsed ? "-rotate-90" : ""}`} aria-hidden />
          </span>
        </button>
      </h2>
      {dueDate && (
        <button
          type="button"
          onClick={() => onStartEdit(week)}
          aria-label={t("Edit due date for week {week}", { week })}
          className={`mb-3 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition ${
            isCustom
              ? "bg-accent/15 text-card-foreground hover:bg-accent/25"
              : "bg-pink/15 text-card-foreground hover:bg-pink/25"
          }`}
        >
          <Calendar className="h-3 w-3" aria-hidden />
          {t("Due {date}", { date: dueDate.toLocaleDateString(dateLocale(lang), { month: "short", day: "numeric" }) })}
        </button>
      )}
      {isEditing && (
        <DueDateEditor
          lang={lang}
          week={week}
          dueIsoForInput={dueIsoForInput}
          isCustom={isCustom}
          onChange={onChangeDueDate}
          onClose={onCloseEdit}
        />
      )}
      {!isCollapsed && (
        <ul className="space-y-3">
          {steps.map((s) => (
            <StepItem key={s.id} lang={lang} step={s} onToggle={onToggleStep} />
          ))}
        </ul>
      )}
    </div>
  );
}
