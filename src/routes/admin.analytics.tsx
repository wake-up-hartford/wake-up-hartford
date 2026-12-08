import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Card } from "@/components/ui/card";
import { getAnalytics } from "@/lib/admin.functions";

export const Route = createFileRoute("/admin/analytics")({
  head: () => ({
    meta: [
      { title: "Analytics — Admin" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AnalyticsPage,
});

type Range = "today" | "7d" | "all";

const RANGES: ReadonlyArray<{ value: Range; label: string }> = [
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "all", label: "All time" },
];

const DOMAIN_LABELS: Record<string, string> = {
  housing: "Housing",
  food: "Food",
  health: "Health",
  income: "Income",
  debt: "Debt",
  legal: "Legal",
  safety: "Safety",
  support: "Community",
};

function AnalyticsPage() {
  const [range, setRange] = useState<Range>("today");
  const [excludeAdmins, setExcludeAdmins] = useState(true);
  const fetchAnalytics = useServerFn(getAnalytics);
  const q = useQuery({
    queryKey: ["admin-analytics", range, excludeAdmins],
    queryFn: () => fetchAnalytics({ data: { range, excludeAdmins } }),
    // Keeps the numbers fresh on a screen left open during an event.
    refetchInterval: 60_000,
  });
  const d = q.data;

  return (
    <AdminLayout title="Analytics">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Time period" className="inline-flex rounded-full border border-border bg-card p-1">
          {RANGES.map((r) => (
            <button
              key={r.value}
              type="button"
              aria-pressed={range === r.value}
              onClick={() => setRange(r.value)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                range === r.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-5 w-5 accent-primary"
            checked={excludeAdmins}
            onChange={(e) => setExcludeAdmins(e.target.checked)}
          />
          Leave out admins
        </label>
        <button
          type="button"
          onClick={() => q.refetch()}
          className="ml-auto inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <RefreshCw className={`h-4 w-4 ${q.isFetching ? "animate-spin" : ""}`} aria-hidden />
          Refresh
        </button>
      </div>

      <p className="mb-4 text-xs text-muted-foreground">
        {range === "today" ? "Since midnight today (Hartford time). " : ""}
        Updates every minute.
        {d && d.excludedAdmins > 0 ? ` ${d.excludedAdmins} admin account${d.excludedAdmins === 1 ? "" : "s"} left out.` : ""}
      </p>

      {q.isLoading && <div className="text-muted-foreground">Loading…</div>}
      {q.error && <div className="text-destructive">Couldn&apos;t load analytics: {(q.error as Error).message}</div>}

      {d && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <Stat label="Unique visitors" value={d.visitors} sub="Used the site or looked something up" />
            <Stat label="Sign-ups" value={d.signups} sub="New accounts with an email" />
            <Stat label="Plans made" value={d.plans.made} sub={`${d.plans.stepsCheckedOff} ${d.plans.stepsCheckedOff === 1 ? "step" : "steps"} checked off`} />
            <Stat label="Plans started" value={d.plans.started} sub="At least one step checked off" />
            <Stat label="Plans completed" value={d.plans.completed} sub="Every step checked off" />
            <Stat label="Feedback surveys" value={d.feedback} sub={`"Got 30 seconds?" answers`} />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Card className="p-4">
              <h2 className="mb-3 text-sm font-semibold">Your Home lookups</h2>
              <Row label="Addresses looked up" value={d.addresses.lookups} />
              <Row label="Different addresses" value={d.addresses.unique} />
              <Row label="People who looked one up" value={d.sections.home} />
            </Card>
            <Card className="p-4">
              <h2 className="mb-3 text-sm font-semibold">Your Block lookups</h2>
              <Row label="Neighborhoods looked up" value={d.neighborhoods.lookups} />
              <Row label="Different neighborhoods" value={d.neighborhoods.unique} />
              <Row label="People who looked one up" value={d.sections.block} />
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Card className="p-4">
              <h2 className="mb-3 text-sm font-semibold">Your Life survey</h2>
              <Row label="Started the survey" value={d.survey.started} />
              <Row label="Finished it" value={d.survey.finished} />
              <Row label="Made a plan" value={d.plans.made} />
              <Row label="Asked for Spanish" value={d.survey.spanish} />
            </Card>
            <Card className="p-4">
              <h2 className="mb-1 text-sm font-semibold">Areas marked &ldquo;Needs help now&rdquo;</h2>
              <p className="mb-3 text-xs text-muted-foreground">Number of finished surveys that flagged each area.</p>
              <Bars items={d.needsHelpNow.map((n) => ({ name: DOMAIN_LABELS[n.domain] ?? n.domain, count: n.count }))} />
            </Card>
          </div>

          <Card className="p-4">
            <h2 className="mb-3 text-sm font-semibold">Most looked-up neighborhoods</h2>
            <Bars items={d.neighborhoods.top} />
          </Card>

          <p className="text-xs text-muted-foreground">
            Visitors are counted once they look up an address or neighborhood, start the survey, or sign in.
            Before December 9, 2026, lookups weren&apos;t counted for visitors who hadn&apos;t started the survey or signed in.
          </p>
        </div>
      )}
    </AdminLayout>
  );
}

function Stat({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <Card className="p-3 text-center">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-mono text-3xl font-semibold">{value}</div>
      {sub && <div className="text-[11px] text-muted-foreground">{sub}</div>}
    </Card>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-baseline justify-between border-b border-border py-1.5 text-sm last:border-0">
      <span>{label}</span>
      <span className="font-mono font-semibold">{value}</span>
    </div>
  );
}

function Bars({ items }: { items: Array<{ name: string; count: number }> }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">None yet.</p>;
  const max = Math.max(...items.map((i) => i.count));
  return (
    <ul className="space-y-2">
      {items.map((i) => (
        <li key={i.name} className="text-sm">
          <div className="flex justify-between">
            <span>{i.name}</span>
            <span className="font-mono font-semibold">{i.count}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-muted">
            <div className="h-2 rounded-full bg-primary" style={{ width: `${(i.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
