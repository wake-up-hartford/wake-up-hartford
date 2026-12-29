import { createFileRoute, Link } from "@tanstack/react-router";
import { siteUrl } from "@/lib/site";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { NewPageIcon } from "@/components/NewPageIcon";
import wuwLogo from "@/assets/wake-up-hartford.png";
import { CrisisFlags } from "@/components/plan/CrisisFlags";
import { PlanFooterActions } from "@/components/plan/PlanFooterActions";
import { PlanHeader } from "@/components/plan/PlanHeader";
import { SharePlanCard } from "@/components/plan/SharePlanCard";
import { WeekCard } from "@/components/plan/WeekCard";
import { useAuth } from "@/hooks/use-auth";
import { useAutoCollapseWeeks } from "@/hooks/use-auto-collapse-weeks";

import { useWeekDueDates } from "@/hooks/use-week-due-dates";
import { getPlan, toggleStep } from "@/lib/stabilization-plan.functions";
import { translator } from "@/lib/spanish";
import { NAVIGATOR_CREDIT, NAVIGATOR_URL, type PlanShape, type StepRow } from "@/lib/plan-types";

export const Route = createFileRoute("/plan/$planId")({
  head: () => ({
    meta: [
      { title: "Your 30-Day Plan — Wake Up Hartford" },
      { name: "description", content: "Your free 30-day plan, with steps you can start this week." },
      { property: "og:title", content: "Your 30-Day Plan — Wake Up Hartford" },
      { property: "og:description", content: "Your free 30-day plan, with steps you can start this week." },
      { property: "og:url", content: siteUrl("/plan") },
      { property: "og:image", content: siteUrl("/og-image.jpg") },
    ],
    links: [
      { rel: "canonical", href: siteUrl("/plan") },
    ],
  }),
  component: PlanPage,
});

function PlanPage() {
  const { planId } = Route.useParams();
  const { user, loading, isAnonymous } = useAuth({ ensureAnonymous: true });
  const fetchPlan = useServerFn(getPlan);
  const qc = useQueryClient();
  const toggleFn = useServerFn(toggleStep);

  const { setWeekDueDate, getWeekDueDate } = useWeekDueDates(planId);
  const [editingWeek, setEditingWeek] = useState<number | null>(null);
  const [isPrinting, setIsPrinting] = useState(false);

  useEffect(() => {
    const before = () => setIsPrinting(true);
    const after = () => setIsPrinting(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);


  const { data, isLoading, error } = useQuery({
    queryKey: ["plan", planId],
    queryFn: () => fetchPlan({ data: { planId } }),
    enabled: !!user,
  });

  const mut = useMutation({
    mutationFn: (vars: { stepId: string; done: boolean }) => toggleFn({ data: vars }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["plan", planId] }),
  });

  const plan = (data?.plan?.plan ?? null) as PlanShape | null;
  const generatedAt = (data?.plan?.generated_at ?? null) as string | null;
  const steps = (data?.steps ?? []) as StepRow[];
  const { collapsedWeeks, toggleWeekCollapse } = useAutoCollapseWeeks(steps);

  if (loading || isLoading) {
    return <AppShell><p className="text-muted-foreground">Loading your plan…</p></AppShell>;
  }
  if (error || !data || !plan) {
    const signedIn = !!user && !isAnonymous;
    return (
      <AppShell>
        <p className="text-destructive mb-3">
          {(error as Error)?.message ?? "Couldn't load this plan."}
        </p>
        <p className="text-sm text-muted-foreground mb-4">
          {signedIn
            ? "This plan isn't on your account. It may have been made as a guest on another phone or browser."
            : "If this plan is on your account, sign in to view it."}
        </p>
        <div className="flex flex-wrap gap-3">
          {signedIn && (
            <Link
              to="/plans"
              className="inline-flex items-center justify-center pop-btn rounded-full bg-pink px-5 py-3 font-display text-[14px] font-bold uppercase tracking-wide text-primary-foreground"
            >
              Go to my plans
            </Link>
          )}
          {!signedIn && (
            <Link
              to="/auth"
              className="inline-flex items-center justify-center pop-btn rounded-full bg-pink px-5 py-3 font-display text-[14px] font-bold uppercase tracking-wide text-primary-foreground"
            >
              Sign in
            </Link>
          )}
        </div>
      </AppShell>
    );
  }

  const stepsByWeek = new Map<number, StepRow[]>();
  for (const s of steps) {
    const arr = stepsByWeek.get(s.week) ?? [];
    arr.push(s);
    stepsByWeek.set(s.week, arr);
  }
  const total = steps.length;
  const done = steps.filter((s) => s.completed_at).length;
  // Hartford Navigator asks for a credit near its listings.
  const navigatorUsed = steps.some((s) => s.resource?.source === "navigator");
  const navigatorOutdated = steps.some((s) => s.resource?.source === "navigator" && s.resource.outdated);

  // The plan page matches the language the plan was written in.
  const lang = plan.language ?? "en";
  const t = translator(lang);

  const handleToggleStep = (stepId: string, isDone: boolean) => {
    mut.mutate({ stepId, done: isDone });
  };

  return (
    <AppShell>
      <div id="print-plan" lang={lang}>
      {/* The site header isn't printed, so the printed plan gets its own logo. */}
      <img
        src={wuwLogo}
        alt="Wake Up Hartford"
        width={1600}
        height={600}
        className="mb-4 hidden h-16 w-auto print:block"
      />

      <Link to="/plans" className="no-print mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" /> {t("Back to Your Plans")}
      </Link>

      <PlanHeader
        lang={lang}
        user={user}
        generatedAt={generatedAt}
        prioritySummary={plan.priority_summary}
        done={done}
        total={total}
      />

      <CrisisFlags flags={plan.crisis_flags ?? []} lang={lang} />

      <div className="space-y-4">
        {[1, 2, 3, 4].map((w) => {
          const weekMeta = plan.weeks.find((x) => x.week === w);
          const ws = stepsByWeek.get(w) ?? [];
          const { dueDate, isCustom } = getWeekDueDate(w, generatedAt);
          return (
            <WeekCard
              key={w}
              lang={lang}
              week={w}
              focus={weekMeta?.focus}
              steps={ws}
              dueDate={dueDate}
              isCustom={isCustom}
              isCollapsed={!isPrinting && collapsedWeeks.has(w)}
              isEditing={editingWeek === w}
              onToggleCollapse={toggleWeekCollapse}
              onStartEdit={(week) => setEditingWeek(editingWeek === week ? null : week)}
              onCloseEdit={() => setEditingWeek(null)}
              onChangeDueDate={setWeekDueDate}
              onToggleStep={handleToggleStep}
            />
          );
        })}
      </div>

      {navigatorUsed && (
        <p className="mt-4 text-center text-[12px] text-muted-foreground">
          <a href={NAVIGATOR_URL} target="_blank" rel="noopener noreferrer" className="underline">
            {NAVIGATOR_CREDIT} <NewPageIcon className="h-3 w-3" />
          </a>
          {navigatorOutdated && `. ${t("Some listings may have changed; check Hartford Navigator for current details.")}`}
        </p>
      )}

      {isAnonymous && (
        <div className="no-print">
          <Link
            id="save-plan-section"
            to="/auth"
            onClick={() => {
              if (typeof window !== "undefined") {
                window.localStorage.setItem("wuw:postAuthRedirect", `/plan/${planId}`);
                window.localStorage.setItem("wuw:authIntent", "save");
              }
            }}
            className="mt-6 flex w-full items-center justify-center pop-btn rounded-full bg-pink px-5 py-3 font-display text-[14px] font-bold uppercase tracking-wide text-primary-foreground"
          >
            {t("Save this plan")}
          </Link>
          <p className="mt-2 text-center text-[12px] text-muted-foreground">
            {t("Sign in or create a free account to come back to it on any phone or computer.")}
          </p>
        </div>
      )}

      <div className="no-print">
        <SharePlanCard
          planData={{
            plan,
            steps,
            generatedAt,
          }}
        />
        <PlanFooterActions lang={lang} isAnonymous={isAnonymous} />
      </div>

      </div>
    </AppShell>
  );
}

