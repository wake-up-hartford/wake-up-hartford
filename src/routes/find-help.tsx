import { createFileRoute, Link } from "@tanstack/react-router";
import { siteUrl } from "@/lib/site";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { BedDouble, ChevronLeft, Phone, ExternalLink, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { AppShell, Card } from "@/components/AppShell";
import { NewPageIcon } from "@/components/NewPageIcon";
import { ScriptWord } from "@/components/ScriptWord";
import { Button } from "@/components/ui/button";
import { FIXED_RESOURCES, type FixedResource, type HelpNeed } from "@/data/fixed-resources";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { findNavigatorHelp } from "@/lib/navigator.functions";
import type { NavigatorHelpListing } from "@/lib/navigator-resources";
import { NAVIGATOR_CREDIT, NAVIGATOR_URL } from "@/lib/plan-types";
import { isTwoOneOneShelter } from "@/lib/shelter-intake";

const search = z.object({
  state: fallback(z.string().regex(/^\d{2}$/), "09").default("09"),
  county: fallback(z.string().regex(/^\d{3}$/), "003").default("003"),
  tract: fallback(z.string().regex(/^\d{6}$/), "500100").default("500100"),
  name: fallback(z.string(), "").default(""),
  neighborhood: fallback(z.string(), "").default(""),
});

export const Route = createFileRoute("/find-help")({
  validateSearch: zodValidator(search),
  head: () => ({
    meta: [
      { title: "Find Help — Wake Up Hartford" },
      {
        name: "description",
        content:
          "Tell us what you need and we'll show Hartford programs and Connecticut hotlines that can help.",
      },
      { property: "og:title", content: "Find Help — Wake Up Hartford" },
      { property: "og:description", content: "Tell us what you need and we'll show Hartford programs and Connecticut hotlines that can help." },
      { property: "og:url", content: siteUrl("/find-help") },
      { property: "og:image", content: siteUrl("/og-image.jpg") },
    ],
    links: [
      { rel: "canonical", href: siteUrl("/find-help") },
    ],
  }),
  component: FindHelpPage,
});

type NeedOption = {
  id: HelpNeed;
  label: string;
  hint: string;
};

const NEEDS: NeedOption[] = [
  { id: "housing", label: "Housing / eviction", hint: "Landlord problems, eviction notice, unsafe unit, homelessness" },
  { id: "rent", label: "Help paying rent", hint: "Behind on rent or utilities, need emergency assistance" },
  { id: "food", label: "Food", hint: "Food pantry, free meals, help signing up for SNAP" },
  { id: "health", label: "Health care", hint: "Need a doctor, dentist, or behavioral health support" },
  { id: "uninsured", label: "Health insurance", hint: "Uninsured or need help enrolling in coverage" },
  { id: "jobs", label: "Work / job training", hint: "Looking for a job, training, or unemployment help" },
  { id: "income", label: "Income / benefits", hint: "Tax credits, benefits enrollment, financial help" },
  { id: "education", label: "Education / GED / ESL", hint: "Finish high school, learn English, college prep" },
  { id: "youth", label: "Kids & youth", hint: "Support for children, students, and young adults" },
  { id: "legal", label: "Legal help", hint: "Free civil legal aid — housing, benefits, family" },
  { id: "civic", label: "Civic / voting / city issues", hint: "Voter registration, report vacant or neglected buildings, organize neighbors" },
];

function FindHelpPage() {
  const { state, county, tract, name, neighborhood } = Route.useSearch();
  const tractName = name || tract;
  const tractLabel = neighborhood || "Hartford";
  const [selected, setSelected] = useState<Set<HelpNeed>>(new Set());

  const toggle = (id: HelpNeed) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const grouped = useMemo(() => groupResources(FIXED_RESOURCES, selected), [selected]);
  const matches = useMemo(() => grouped.flatMap((g) => g.resources), [grouped]);
  const hasSelection = selected.size > 0;

  return (
    <AppShell>
      <div className="mb-4">
        <Link
          to="/neighborhood-actions"
          search={{ neighborhood }}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" /> Back to actions
        </Link>
      </div>

      <header className="mb-5">
        <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-pink">{tractLabel}</p>
        <h1 className="font-display text-[26px] font-extrabold uppercase leading-tight text-foreground">
          Find help <span className="font-script normal-case text-pink"><ScriptWord>near you</ScriptWord></span>
        </h1>
        <p className="mt-3 text-[15px] text-muted-foreground"><strong className="font-semibold text-foreground">Asking for help isn't a weakness. These programs exist because so many families face the same hard choices.</strong> Check what you need, and we'll show Hartford programs and Connecticut hotlines that can help.</p>
      </header>

      <Card className="mb-5">
        <p className="mb-3 uppercase tracking-[0.18em] text-primary font-bold text-sm">
          What do you need help with?
        </p>
        <p className="mb-3 text-sm text-muted-foreground">
          Scroll to the bottom to see the resources.
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {NEEDS.map((n) => {
            const on = selected.has(n.id);
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => toggle(n.id)}
                className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                  on
                    ? "border-pink bg-pink/10"
                    : "border-border bg-card/60 hover:border-foreground/30"
                }`}
              >
                <span
                  className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border ${
                    on ? "border-pink bg-pink text-primary-foreground" : "border-border/40 bg-background/40"
                  }`}
                  aria-hidden
                >
                  {on && (
                    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3">
                      <path d="M3 8.5l3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-card-foreground">{n.label}</span>
                  <span className="block text-xs text-muted-foreground">{n.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
        {hasSelection && (
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="mt-3 text-xs text-muted-foreground underline hover:text-foreground"
          >
            Clear all
          </button>
        )}
      </Card>

      {hasSelection ? (
        <>
          {selected.has("housing") && <ShelterNotice />}
          {grouped.length > 0 && (
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Hotlines and city services
            </h3>
          )}
          <div className="space-y-5">
            {grouped.map((group) => (
              <div key={group.tag}>
                <h4 className="mb-2 text-sm font-bold uppercase tracking-[0.14em] text-primary">
                  {group.label}
                </h4>
                <div className="space-y-2.5">
                  {group.resources.map((r) => (
                    <ResourceRow key={r.id} resource={r} />
                  ))}
                </div>
              </div>
            ))}
          </div>
          <NavigatorSection selected={selected} fixed={matches} />
        </>
      ) : (
        <Card>
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
              <Search className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-card-foreground">Pick at least one need above</p>
              <p className="mt-1 text-sm text-card-foreground/70">
                In a hurry? Call <a href="tel:211" className="font-semibold text-pink-deep underline">2-1-1</a> — Connecticut's free 24/7 referral line.
              </p>
            </div>
          </div>
        </Card>
      )}

      <div className="mt-6">
        <Link
          to="/neighborhood-actions"
          search={{ neighborhood }}
        >
          <Button variant="outline" size="sm">
            <ChevronLeft className="mr-1.5 h-3.5 w-3.5" /> Back to all actions
          </Button>
        </Link>
      </div>
    </AppShell>
  );
}

// Shelters in Connecticut take new guests only through 2-1-1 (Unified Intake),
// so people looking for a bed shouldn't call shelters one by one.
function ShelterNotice() {
  return (
    <div className="mb-6 rounded-2xl border-2 border-pink bg-card p-4 text-card-foreground">
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-pink/15 text-pink-deep">
          <BedDouble className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="font-display text-[17px] font-bold leading-snug">Need a place to stay tonight? Call 2-1-1.</p>
          <p className="mt-1 text-sm text-card-foreground/80">
            In Connecticut, shelters take new guests only through 2-1-1. Calling a shelter directly won't get you a bed.
            2-1-1 is free and answers 24 hours a day.
          </p>
          <a
            href="tel:211"
            className="mt-3 inline-flex items-center gap-2 rounded-full bg-pink px-5 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90"
          >
            <Phone className="h-4 w-4" /> Call 2-1-1
          </a>
          <p className="mt-3 text-xs text-card-foreground/70">
            Not safe at home? Call CT Safe Connect at{" "}
            <a href="tel:8887742900" className="font-semibold text-pink-deep underline">888-774-2900</a>, any time.
          </p>
        </div>
      </div>
    </div>
  );
}

function groupResources(
  all: FixedResource[],
  selected: Set<HelpNeed>,
): { tag: HelpNeed; label: string; resources: FixedResource[] }[] {
  if (selected.size === 0) return [];
  const orderedNeeds = NEEDS.filter((n) => selected.has(n.id));
  const assigned = new Set<string>();
  const groups: { tag: HelpNeed; label: string; resources: FixedResource[] }[] = [];
  for (const need of orderedNeeds) {
    const resources = all.filter(
      (r) => !assigned.has(r.id) && r.helpNeeds.includes(need.id),
    );
    resources.forEach((r) => assigned.add(r.id));
    if (resources.length > 0) {
      groups.push({ tag: need.id, label: need.label, resources });
    }
  }
  return groups;
}

function ResourceRow({ resource }: { resource: FixedResource }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 text-card-foreground">
      <p className="font-semibold text-card-foreground">{resource.name}</p>
      <p className="mt-1 text-xs text-card-muted-foreground">{resource.description}</p>
      <div className="mt-2 flex flex-wrap gap-3 text-sm">
        {resource.phone && (
          <a
            href={`tel:${resource.phone.replace(/[^0-9]/g, "")}`}
            className="inline-flex items-center gap-1 font-semibold text-pink-deep hover:underline"
          >
            <Phone className="h-3.5 w-3.5" /> {resource.phone}
          </a>
        )}
        {resource.url && (
          <a
            href={resource.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-primary-deep hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Website
          </a>
        )}
      </div>
    </div>
  );
}

// A website without "www." or a trailing slash, to spot the same program twice.
function siteKey(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return (u.hostname.replace(/^www\./, "") + u.pathname.replace(/\/+$/, "")).toLowerCase();
  } catch {
    return null;
  }
}

// Listings from Hartford Navigator (hfdnavigator.com), copied weekly. Listings
// already shown above from our fixed list are left out.
function NavigatorSection({ selected, fixed }: { selected: Set<HelpNeed>; fixed: FixedResource[] }) {
  const fetchListings = useServerFn(findNavigatorHelp);
  const tags = useMemo(() => NEEDS.filter((n) => selected.has(n.id)).map((n) => n.id), [selected]);
  const q = useQuery({
    queryKey: ["navigator-help", tags],
    queryFn: () => fetchListings({ data: { tags } }),
    enabled: tags.length > 0,
    staleTime: 10 * 60 * 1000,
  });

  const groups = useMemo(() => {
    const data = q.data;
    if (data?.status !== "ok") return [];
    const fixedNames = new Set(fixed.map((r) => r.name.toLowerCase()));
    const fixedSites = new Set(fixed.map((r) => siteKey(r.url)));
    const shownAbove = (l: NavigatorHelpListing) =>
      fixedNames.has(l.name.toLowerCase()) || (l.website != null && fixedSites.has(siteKey(l.website)));
    const assigned = new Set<string>();
    return NEEDS.filter((n) => selected.has(n.id))
      .map((need) => {
        const listings = data.listings.filter(
          (l) => !assigned.has(l.id) && l.tags.includes(need.id) && !shownAbove(l),
        );
        listings.forEach((l) => assigned.add(l.id));
        return { tag: need.id, label: need.label, listings };
      })
      .filter((g) => g.listings.length > 0);
  }, [q.data, selected, fixed]);

  const credit = (
    <a href={NAVIGATOR_URL} target="_blank" rel="noreferrer" className="underline">
      {NAVIGATOR_CREDIT} <NewPageIcon className="h-3 w-3" />
    </a>
  );

  if (q.isLoading) {
    return <p className="mt-8 text-sm text-muted-foreground">Loading more listings from Hartford Navigator…</p>;
  }
  if (q.isError || q.data?.status === "unavailable") {
    return (
      <Card className="mt-8">
        <p className="text-sm text-card-foreground">
          Find more Hartford programs on{" "}
          <a href={NAVIGATOR_URL} target="_blank" rel="noreferrer" className="font-semibold text-pink-deep underline">
            Hartford Navigator <NewPageIcon />
          </a>
          .
        </p>
      </Card>
    );
  }
  if (groups.length === 0) {
    if (fixed.length > 0) return null;
    return (
      <Card>
        <p className="text-sm text-card-foreground/70">
          No exact matches. Try selecting fewer needs, or call{" "}
          <a href="tel:211" className="font-semibold text-pink-deep underline">2-1-1</a> — Connecticut's free 24/7
          referral line.
        </p>
      </Card>
    );
  }

  const total = groups.reduce((n, g) => n + g.listings.length, 0);
  return (
    <section className="mt-8">
      <h3 className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        {total} {fixed.length > 0 ? "more " : ""}from Hartford Navigator
      </h3>
      <p className="mb-3 text-xs text-muted-foreground">{credit}</p>
      <div className="space-y-5">
        {groups.map((group) => (
          <NavigatorGroup key={group.tag} label={group.label} listings={group.listings} />
        ))}
      </div>
    </section>
  );
}

const FIRST_SHOWN = 5;

function NavigatorGroup({ label, listings }: { label: string; listings: NavigatorHelpListing[] }) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? listings : listings.slice(0, FIRST_SHOWN);
  return (
    <div>
      <h4 className="mb-2 text-sm font-bold uppercase tracking-[0.14em] text-primary">{label}</h4>
      <div className="space-y-2.5">
        {shown.map((l) => (
          <NavigatorRow key={l.id} listing={l} />
        ))}
      </div>
      {listings.length > FIRST_SHOWN && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="mt-2 text-xs font-semibold text-primary underline"
        >
          {showAll ? "Show fewer" : `Show all ${listings.length}`}
        </button>
      )}
    </div>
  );
}

function NavigatorRow({ listing }: { listing: NavigatorHelpListing }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 text-card-foreground">
      <p className="font-semibold text-card-foreground">{listing.name}</p>
      {isTwoOneOneShelter(listing) && (
        <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-pink/15 px-2.5 py-1 text-xs font-semibold text-pink-deep">
          <BedDouble className="h-3.5 w-3.5" /> For a bed, call{" "}
          <a href="tel:211" className="underline">2-1-1</a>
        </p>
      )}
      {listing.organization && <p className="text-xs text-card-muted-foreground">{listing.organization}</p>}
      {listing.description && <p className="mt-1 text-xs text-card-muted-foreground">{listing.description}</p>}
      {(listing.address || listing.cost) && (
        <p className="mt-1 text-xs text-card-muted-foreground">
          {[listing.address, listing.cost].filter(Boolean).join(" · ")}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-3 text-sm">
        {listing.phone && (
          <a
            href={`tel:${listing.phone.replace(/[^0-9]/g, "")}`}
            className="inline-flex items-center gap-1 font-semibold text-pink-deep hover:underline"
          >
            <Phone className="h-3.5 w-3.5" /> {listing.phone}
          </a>
        )}
        {listing.website && (
          <a
            href={listing.website}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-primary-deep hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Website
          </a>
        )}
        <a
          href={listing.detailsUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-primary-deep hover:underline"
        >
          <ExternalLink className="h-3.5 w-3.5" /> Details on Hartford Navigator
        </a>
      </div>
    </div>
  );
}
