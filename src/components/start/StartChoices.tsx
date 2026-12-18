import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Building2, Trees, HeartHandshake, ChevronRight, Phone, LifeBuoy } from "lucide-react";
import { NewPageIcon } from "@/components/NewPageIcon";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { listMyPlans } from "@/lib/stabilization-plan.functions";

// The start page's working parts: the three choices, the profile or register
// button and Quick Tools, on the start page (/).

export function getFirstName(user: ReturnType<typeof useAuth>["user"]): string | null {
  if (!user) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const candidates = [meta.first_name, meta.given_name, meta.full_name, meta.name];
  for (const c of candidates) {
    if (typeof c === "string" && c.trim()) return c.trim().split(/\s+/)[0];
  }
  if (user.email) return user.email.split("@")[0];
  return null;
}

/** First name for the greeting, from the profile or the sign-in details. */
export function useFirstName() {
  const { user } = useAuth();
  const { data: profile } = useQuery({
    queryKey: ["profile-greeting", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("first_name").eq("id", user!.id).maybeSingle();
      return data;
    },
  });
  return profile?.first_name?.trim() || getFirstName(user);
}

export function StartChoices() {
  const { user } = useAuth();
  const fetchPlans = useServerFn(listMyPlans);
  const { data: plansData } = useQuery({
    queryKey: ["my-plans"],
    queryFn: () => fetchPlans({}),
    enabled: !!user,
    staleTime: 60 * 1000,
  });
  const latest = plansData?.plans[0] as { id: string; totalSteps?: number; doneSteps?: number } | undefined;
  const pct = latest && latest.totalSteps ? Math.round(((latest.doneSteps ?? 0) / latest.totalSteps) * 100) : null;

  return (
    <>
      <p className="mb-3 mt-6 font-display text-[20px] font-extrabold leading-tight text-foreground">Tap one to get started:</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <PillarCard
          num="01" to={latest ? undefined : "/life"} planId={latest?.id}
          icon={HeartHandshake} title="Your Life" body="Tell us what you're facing. Get a free 30-day plan built for you." tone="life" time="~5–8 min"
          progress={pct}
        />
        <PillarCard num="02" to="/home" icon={Building2} title="Your Home" body="Look up any Hartford address. See code violations, 311 complaints and the owner." tone="home" time="~30 sec" />
        <PillarCard num="03" to="/neighborhood" icon={Trees} title="Your Block" body="See how your neighborhood compares with Connecticut, and the story behind it." tone="block" time="~1 min" />
      </div>


      <div className="relative left-1/2 mt-10 flex w-screen -translate-x-1/2 justify-center bg-plum px-4 py-4">
        {!user ? (
          <Link to="/auth" className="pop-btn inline-flex items-center justify-center rounded-full bg-[#FFBD2E] px-8 py-3 text-[14px] font-bold text-[#171717] hover:opacity-90">
            Register to stay in touch
          </Link>
        ) : (
          <Link to="/profile" className="pop-btn inline-flex items-center justify-center rounded-full bg-[#FFBD2E] px-8 py-3 text-[14px] font-bold text-[#171717] hover:opacity-90">
            See Your Profile
          </Link>
        )}
      </div>

      <h3 className="mb-3 mt-10 text-[13px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Quick Tools</h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ToolCard href="https://www.211ct.org/" icon={Phone} tone="pink" label="Crisis & 211 Help" sub="Get immediate support and local resources." />
        <ToolCard to="/find-help" icon={LifeBuoy} tone="accent" label="Find Local Help" sub="Connect with trusted Hartford organizations." />
      </div>
    </>
  );
}

// Pillar card tones — same pairings as the Start page circles
const PILLAR_TONES = {
  life: { bg: "bg-accent", fg: "text-primary-foreground", soft: "text-primary-foreground/85", softer: "text-primary-foreground/80", shadow: "var(--pink)" },
  home: { bg: "bg-primary", fg: "text-primary-foreground", soft: "text-primary-foreground/75", softer: "text-primary-foreground/70", shadow: "var(--gold)" },
  block: { bg: "bg-pink", fg: "text-primary-foreground", soft: "text-primary-foreground/85", softer: "text-primary-foreground/80", shadow: "var(--accent)" },
} as const;

function PillarCard({
  num, to, planId, title, body, progress, time, tone,
}: {
  num: string; to?: "/home" | "/neighborhood" | "/life"; planId?: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string; body: string; time: string; tone: keyof typeof PILLAR_TONES;
  progress?: number | null;
}) {
  const t = PILLAR_TONES[tone];
  // One full-width row each on phones, three columns on wider screens.
  const inner = (
    <div
      className={`pillar-card flex h-full items-center gap-4 px-4 py-4 sm:flex-col sm:items-stretch sm:gap-0 sm:p-4 ${t.bg}`}
      style={{ "--pop-shadow": t.shadow } as React.CSSProperties}
    >
      <p className={`w-24 shrink-0 font-display font-extrabold uppercase leading-none tracking-tight sm:w-auto sm:text-center ${t.fg}`}>
        <span className="block text-[13px] sm:text-[15px]">{title.split(" ")[0]}</span>
        <span className="block text-[26px] leading-[1.1] sm:text-[34px]">{title.split(" ").slice(1).join(" ")}</span>
      </p>
      <div className="min-w-0 flex-1 sm:mt-2 sm:flex sm:flex-col">
        <p className={`text-[14px] font-medium leading-snug sm:text-center ${t.soft}`}>{body}</p>
        {progress != null && (
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-pop-border/15" aria-label={`Plan ${progress}% complete`}>
            <div className="h-full" style={{ width: `${progress}%`, background: t.shadow }} />
          </div>
        )}
        <div className={`mt-2 flex items-center justify-between text-[12px] sm:mt-auto sm:pt-3 sm:text-[13px] ${t.softer}`}>
          <span>{time}</span>
          <ChevronRight className="h-5 w-5" strokeWidth={2.5} />
        </div>
      </div>
    </div>
  );
  if (planId) return <Link to="/plan/$planId" params={{ planId }} className="block">{inner}</Link>;
  return <Link to={to!} className="block">{inner}</Link>;
}

// Icon tile colors for the Quick Tools cards.
const TOOL_TONES = {
  pink: "bg-pink/15 text-pink-deep",
  accent: "bg-accent/15 text-accent",
} as const;

function ToolCard({
  to, href, icon: Icon, tone, label, sub,
}: { to?: "/find-help"; href?: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; tone: keyof typeof TOOL_TONES; label: string; sub: string }) {
  const cls = "tool-card group flex items-center gap-3 rounded-2xl bg-card p-4";
  const body = (<>
    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${TOOL_TONES[tone]}`}>
      <Icon className="h-5 w-5" strokeWidth={2.25} />
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-[15px] font-semibold leading-tight text-card-foreground">{label}</span>
      <span className="mt-1 block text-[13px] leading-snug text-card-foreground/70">{sub}</span>
    </span>
    {href
      ? <NewPageIcon className="h-4 w-4 shrink-0 text-card-foreground/50" />
      : <ChevronRight className="h-5 w-5 shrink-0 text-card-foreground/50 transition-transform group-hover:translate-x-0.5" />}
  </>);
  return href ? <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>{body}</a> : <Link to={to!} className={cls}>{body}</Link>;
}

