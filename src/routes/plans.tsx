import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { siteUrl } from "@/lib/site";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, FilePlus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { listMyPlans, deletePlan } from "@/lib/stabilization-plan.functions";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";

export const Route = createFileRoute("/plans")({
  head: () => ({
    meta: [
      { title: "Your Plans — Wake Up Hartford" },
      { name: "description", content: "View and manage your 30-day plans." },
      { property: "og:title", content: "Your Plans — Wake Up Hartford" },
      { property: "og:description", content: "View and manage your 30-day plans." },
      { property: "og:url", content: siteUrl("/plans") },
      { property: "og:image", content: siteUrl("/og-image.jpg") },
    ],
    links: [
      { rel: "canonical", href: siteUrl("/plans") },
    ],
  }),
  component: PlansPage,
});

const DOMAIN_COLORS: Record<string, string> = {
  housing: "bg-gold/20 text-gold ring-1 ring-gold/40",
  food: "bg-gold/20 text-gold ring-1 ring-gold/40",
  health: "bg-pink/15 text-pink ring-1 ring-pink/40",
  income: "bg-primary/15 text-primary ring-1 ring-primary/40",
  debt: "bg-primary/15 text-primary ring-1 ring-primary/40",
  legal: "bg-accent/15 text-accent ring-1 ring-accent/40",
  safety: "bg-pink/15 text-pink ring-1 ring-pink/40",
  support: "bg-accent/15 text-accent ring-1 ring-accent/40",
};
// Plans store the Community area as "support"; show it by the survey's name.
const domainLabel = (d: string) => (d.toLowerCase() === "support" ? "community" : d);
const domainClass = (d: string) =>
  DOMAIN_COLORS[d.toLowerCase()] ?? "bg-accent/15 text-accent ring-1 ring-accent/20";

function PlansPage() {
  const nav = useNavigate();
  const { user, loading, signOut } = useAuth();
  const fetchPlans = useServerFn(listMyPlans);
  const removePlan = useServerFn(deletePlan);
  const qc = useQueryClient();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      if (typeof window !== "undefined") {
        window.localStorage.setItem("wuw:postAuthRedirect", "/plans");
      }
      nav({ to: "/auth" });
    }
  }, [user, loading, nav]);

  const { data, isLoading } = useQuery({
    queryKey: ["my-plans"],
    queryFn: () => fetchPlans({}),
    enabled: !!user,
  });

  const handleDelete = async (e: React.MouseEvent, planId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!window.confirm("Delete this plan? This cannot be undone.")) return;
    setDeletingId(planId);
    try {
      await removePlan({ data: { planId } });
      toast.success("Plan deleted");
      await qc.invalidateQueries({ queryKey: ["my-plans"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't delete plan");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <AppShell>
      <Link
        to="/dashboard"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> Back to Dashboard
      </Link>
      <h1 className="font-display text-3xl text-foreground">Your plans</h1>
      <p className="mt-2 text-[14px] text-muted-foreground">
        <strong className="font-semibold text-foreground">Change takes time. Come back to your plan, check off steps and keep going.</strong> Plans you made from the Your Life survey are saved here.
      </p>

      <div className="mt-5 space-y-3">
        {isLoading && <p className="text-muted-foreground">Loading…</p>}
        {data?.plans.length === 0 && (
          <p className="text-[14px] text-muted-foreground">No plans yet. Take the survey to create your first one.</p>
        )}
        {data?.plans.map((p, i) => {
          const pct = p.totalSteps > 0 ? Math.round((p.doneSteps / p.totalSteps) * 100) : 0;
          const popColor = ["pop-orange", "pop-pink", "pop-purple", "pop-cyan"][i % 4];
          return (
            <div
              key={p.id}
              className={`pop-card ${popColor} relative rounded-xl bg-card`}
            >
              <button
                type="button"
                onClick={(e) => handleDelete(e, p.id)}
                disabled={deletingId === p.id}
                aria-label="Delete plan"
                className="absolute right-2 top-2 z-10 rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-destructive disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <Link
                to="/plan/$planId"
                params={{ planId: p.id }}
                className="flex flex-col gap-2 p-4 pr-12"
              >
                <p className="font-display text-[16px] font-bold leading-tight text-card-foreground">
                  Made {new Date(p.generated_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
                </p>
                {p.totalWeeks > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[12px] text-muted-foreground">
                      <span>
                        Week {p.currentWeek} of {p.totalWeeks} · {p.doneSteps} of {p.totalSteps} steps done
                      </span>
                      <span className="font-medium text-card-foreground">{pct}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full bg-pink transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )}
                {p.priority_domains.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {p.priority_domains.map((d) => (
                      <span key={d} className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${domainClass(d)}`}>
                        {domainLabel(d)}
                      </span>
                    ))}
                  </div>
                )}
                <p className="text-[13px] leading-snug text-muted-foreground line-clamp-2">{p.summary}</p>
                <div className="flex items-center gap-1 text-[12px] text-muted-foreground">
                  <span>View plan</span>
                  <ChevronRight className="h-3 w-3" />
                </div>
              </Link>
            </div>
          );
        })}
      </div>

      <Link
        to="/life"
        className="mt-6 pop-btn flex w-full items-center justify-center gap-2 rounded-full bg-pink px-5 py-3 font-display text-[15px] font-bold uppercase tracking-wide text-primary-foreground transition-transform active:scale-[0.99] disabled:opacity-60"
      >
        <FilePlus className="h-4 w-4" /> Start a new survey
      </Link>

      {user && (
        <button onClick={signOut} className="mt-8 w-full text-center text-[13px] text-muted-foreground hover:text-foreground">
          Sign out
        </button>
      )}
    </AppShell>
  );
}
