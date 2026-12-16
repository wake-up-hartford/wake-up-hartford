import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { siteUrl } from "@/lib/site";

import { AlertTriangle, Triangle, FileWarning, Phone, ChevronDown, Search, MapPin, ArrowRight, Megaphone, Printer, Building2, Mail, Briefcase, Loader2 } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { lazy, Suspense, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BackLink } from "@/components/BackLink";
import { NewPageIcon } from "@/components/NewPageIcon";
import { AppShell, Card, SeverityPill } from "@/components/AppShell";
import { ScriptWord } from "@/components/ScriptWord";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { BuildingStoryDialog } from "@/components/BuildingStoryDialog";
import { useStoredAddress } from "@/lib/address-store";
import { getCityDataDates, lookupHartfordAddress, suggestHartfordAddresses, type LookupResult, type OtherAddress } from "@/lib/address-lookup.functions";
import type { CaseResult } from "@/lib/code-cases";
import { getOpenHomeReport, setOpenHomeReport } from "@/lib/back-trail";
import { explorerBuildingUrl, explorerStreetUrl } from "@/lib/ctdata-ownership";
import { findExplorerBuilding } from "@/lib/ctdata-ownership.functions";
import { trackEvent } from "@/lib/track-event";

const PickAddressMap = lazy(() =>
  import("@/components/BuildingAddressMap").then((m) => ({ default: m.PickAddressMap })),
);
const AddressLocationMap = lazy(() =>
  import("@/components/BuildingAddressMap").then((m) => ({ default: m.AddressLocationMap })),
);
const AddressStreetView = lazy(() =>
  import("@/components/AddressStreetView").then((m) => ({ default: m.AddressStreetView })),
);

export const Route = createFileRoute("/home")({
  head: () => ({
    meta: [
      { title: "Your Home — Wake Up Hartford" },
      { name: "description", content: "Look up any Hartford address. See code violations and 311 complaints from city records." },
      { property: "og:title", content: "Your Home — Wake Up Hartford" },
      { property: "og:description", content: "Look up any Hartford address and see code violations and 311 complaints in plain language." },
      { property: "og:url", content: siteUrl("/home") },
      { property: "og:image", content: siteUrl("/og-image.jpg") },
    ],
    links: [
      { rel: "canonical", href: siteUrl("/home") },
    ],
  }),
  component: HomePage,
});

type Found = Extract<LookupResult, { status: "found" }>;

function HomePage() {
  const EXAMPLE_TEXT = "e.g., 555 Main Street, Hartford";
  const { save, clear } = useStoredAddress();
  const [query, setQuery] = useState(EXAMPLE_TEXT);
  const [active, setActive] = useState<string | null>(null);
  const [seeded, setSeeded] = useState(false);
  const router = useRouter();
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [debounced, setDebounced] = useState("");

  const lookup = useServerFn(lookupHartfordAddress);
  const suggest = useServerFn(suggestHartfordAddresses);
  const fetchDataDates = useServerFn(getCityDataDates);

  const { data: dataDates } = useQuery({
    queryKey: ["city-data-dates"],
    queryFn: () => fetchDataDates(),
    staleTime: 60 * 60_000,
  });

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), 180);
    return () => clearTimeout(t);
  }, [query]);

  const { data: suggestions = [] } = useQuery({
    queryKey: ["address-suggest", debounced],
    queryFn: () => suggest({ data: { query: debounced } }),
    enabled: suggestOpen && debounced.length >= 2 && debounced !== EXAMPLE_TEXT,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (seeded) return;
    const fromUrl = new URLSearchParams(window.location.search).get("address");
    if (fromUrl) {
      setActive(fromUrl);
      setQuery(fromUrl);
      save(fromUrl);
    } else if (router.state.location.state.reopenReport) {
      // Coming back from a page they opened from their report.
      const address = getOpenHomeReport();
      setActive(address);
      if (address) setQuery(address);
    }
    setSeeded(true);
  }, [seeded, save, router]);

  // Remember the open report, so back links and the browser's Back button can
  // return to it. Runs only when a report opens or closes: reacting to the
  // location would pull people back here as they leave.
  useEffect(() => {
    if (!seeded) return;
    setOpenHomeReport(active);
    if (!!active !== !!router.state.location.state.reopenReport) {
      void router.navigate({ to: "/home", replace: true, resetScroll: false, state: active ? { reopenReport: true } : {} });
    }
  }, [seeded, active, router]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = query.trim();
    if (!v || v === EXAMPLE_TEXT) return;
    trackEvent("home_address_submit", { address: v });
    setActive(v);
    save(v);
  };

  const handleReset = () => {
    setActive(null);
    setQuery(EXAMPLE_TEXT);
    setSeeded(true);
    clear();
  };

  const handleFocus = () => {
    if (query === EXAMPLE_TEXT) setQuery("");
    setSuggestOpen(true);
  };

  const pickSuggestion = (s: { display: string; normalized: string }) => {
    setQuery(s.display);
    setSuggestOpen(false);
    trackEvent("home_address_submit", { address: s.display, source: "autocomplete" });
    setActive(s.display);
    save(s.display);
  };

  // Opens the report for another address at the same property.
  const openAddress = (address: string) => {
    trackEvent("home_address_submit", { address, source: "same_property" });
    setQuery(address);
    setActive(address);
    save(address);
    window.scrollTo({ top: 0 });
  };

  const { data: result, isLoading } = useQuery({
    queryKey: ["hartford-address", active],
    queryFn: () => lookup({ data: { query: active! } }),
    enabled: !!active,
    staleTime: 60_000,
  });

  const found = result?.status === "found" ? (result as Found) : null;

  // Where the data comes from. Shown below the lookup card, and below the
  // address card on a report.
  const dataNote = (
    <Collapsible>
      <div className="mb-4 rounded-xl border-[1.5px] border-warning/45 bg-warning/12 px-3.5 py-2.5 text-xs text-foreground">
        <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 text-left">
          <span className="inline-flex items-center gap-1.5">
            <Triangle className="h-3.5 w-3.5 text-warning-foreground" />
            <span className="text-foreground/70">Tap to learn about this data</span>
          </span>
          <ChevronDown className="h-3.5 w-3.5 transition-transform group-data-[state=open]:rotate-180" />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <p className="mt-2 leading-relaxed text-foreground/90">
            These are the City of Hartford's code enforcement cases
            {dataDates?.violationsFrom ? <> since {dataDates.violationsFrom}</> : null} and 311 requests
            {dataDates?.complaintsFrom ? <> since {dataDates.complaintsFrom}</> : null}, copied each night from data.hartford.gov.
            {dataDates?.violationsThrough && <> Code cases run through <strong>{dataDates.violationsThrough}</strong>.</>}
            {dataDates?.complaintsThrough && <> 311 complaints run through <strong>{dataDates.complaintsThrough}</strong>.</>}
          </p>
          <p className="mt-2 leading-relaxed text-foreground/90">
            The list of addresses comes from the city too. Year built, number of units, the owner and the owner's mailing address come from its property records.
          </p>
          <p className="mt-2 leading-relaxed text-foreground/90">
            Some records can't be matched to a building, like 311 reports made at a street corner, so a home may have more than we show.
          </p>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );

  return (
    <AppShell>
      <div className="mb-4 flex items-center justify-between gap-3">
        <BackLink to="/dashboard" className="" />
        {active && (
          <button
            onClick={handleReset}
            className="ml-auto inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-opacity hover:opacity-80"
          >
            <Search className="h-3.5 w-3.5" /> Look up new address
          </button>
        )}
      </div>

      {!active && (
        <>
          <h1 className="font-display text-3xl font-extrabold uppercase leading-none tracking-tight sm:text-4xl">
            Look Up Any Hartford
            <span className="block font-script text-4xl normal-case leading-none text-pink sm:text-5xl">
              <ScriptWord>Address</ScriptWord>
            </span>
          </h1>
          <p className="mt-3 text-[13px] leading-snug text-foreground/80">
            See any Hartford building's code violations, 311 complaints and owner. Then print the report or write to the landlord.
          </p>


          <Card className="pop-orange mb-5 mt-6">
            <Tabs defaultValue="address" className="w-full">
              <TabsList className="mb-4 grid h-auto w-full grid-cols-2 gap-1 rounded-full border-[1.5px] border-pop-border bg-step-surface p-1">
                <TabsTrigger value="address" className="rounded-full py-1.5 text-xs font-semibold uppercase tracking-wide text-step-surface-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                  Enter Address
                </TabsTrigger>
                <TabsTrigger value="map" className="rounded-full py-1.5 text-xs font-semibold uppercase tracking-wide text-step-surface-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                  Pick on Map
                </TabsTrigger>
              </TabsList>

              <TabsContent value="address">
                <form onSubmit={handleSubmit} className="space-y-3">
                  <label htmlFor="addr" className="block text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Home address
                  </label>
                  <div className="relative">
                    <div className="flex items-center gap-2 rounded-full border-[1.5px] border-pop-border bg-step-resource px-4 py-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
                      <Search className="h-5 w-5 shrink-0 text-muted-foreground" />
                      <input
                        id="addr"
                        maxLength={200}
                        value={query}
                        onChange={(e) => { setQuery(e.target.value); setSuggestOpen(true); }}
                        onFocus={handleFocus}
                        onBlur={() => setTimeout(() => setSuggestOpen(false), 150)}
                        placeholder=""
                        className={`w-full bg-transparent text-base outline-none ${query === EXAMPLE_TEXT ? "text-muted-foreground/80" : "text-foreground"}`}
                        autoComplete="off"
                        inputMode="text"
                        role="combobox"
                        aria-expanded={suggestOpen && suggestions.length > 0}
                        aria-autocomplete="list"
                      />
                    </div>
                    {suggestOpen && suggestions.length > 0 && (
                      <ul
                        role="listbox"
                        className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-border bg-card shadow-lg"
                      >
                        {suggestions.map((s) => (
                          <li key={s.normalized}>
                            <button
                              type="button"
                              onMouseDown={(e) => { e.preventDefault(); pickSuggestion(s); }}
                              className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-sm text-foreground hover:bg-step-surface"
                            >
                              <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
                              <span className="truncate">{s.display}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <button
                    type="submit"
                    className="pop-btn flex w-full items-center justify-center gap-2 rounded-full bg-pink px-5 py-3.5 font-display text-[16px] font-bold uppercase tracking-wide text-primary-foreground transition-transform active:scale-[0.99]"
                  >
                    See the report
                    <ArrowRight className="h-5 w-5" />
                  </button>
                </form>
              </TabsContent>

              <TabsContent value="map">
                <Suspense fallback={<div className="h-[320px] rounded-xl bg-step-surface animate-pulse" />}>
                  <PickAddressMap
                    onPick={(addr) => {
                      trackEvent("home_map_address_click", { address: addr });
                      setQuery(addr);
                      setActive(addr);
                      save(addr);
                    }}
                  />
                </Suspense>
              </TabsContent>
            </Tabs>
          </Card>
          {dataNote}
          <TakeAction />
        </>
      )}


      {active && isLoading && (
        <Card className="mb-5 flex items-center gap-3 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="text-sm">Looking up <strong className="text-foreground">{active}</strong> in Hartford city records…</span>
        </Card>
      )}

      {active && !isLoading && !found && (
        <>
          <NotFoundState query={active} onReset={handleReset} />
          {dataNote}
          <TakeAction />
        </>
      )}

      {found && (
        <>
          <BuildingStoryDialog data={found} />

          <Card className="pop-orange mb-5 bg-primary text-primary-foreground">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 opacity-80" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] uppercase tracking-wider opacity-85">Showing</p>
                <h1 className="truncate font-display text-lg">{found.address.display}</h1>
                <p className="text-sm opacity-80">Hartford, CT · {buildingFacts(found)}</p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
              <Suspense fallback={<div className="h-[180px] rounded-xl bg-black/20 animate-pulse" />}>
                <AddressLocationMap address={found.address.display} />
              </Suspense>
              <Suspense fallback={<div className="h-[180px] rounded-xl bg-black/20 animate-pulse" />}>
                <AddressStreetView address={found.address.display} />
              </Suspense>
            </div>

          </Card>
          {dataNote}

          <Tabs defaultValue="story" className="w-full">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold">2 ways to view Home data</p>
            <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-full border-[1.5px] border-pop-border bg-secondary/60 p-1">
              <TabsTrigger value="story" className="rounded-full py-1.5 text-[11px] font-semibold uppercase tracking-wide text-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Report Card</TabsTrigger>
              <TabsTrigger value="print" className="rounded-full py-1.5 text-[11px] font-semibold uppercase tracking-wide text-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Print</TabsTrigger>
            </TabsList>

            <TabsContent value="story" className="mt-4">
              <DetailedReport data={found} onOpenAddress={openAddress} />
            </TabsContent>
            <TabsContent value="print" className="mt-4">
              <PrintReport data={found} />
            </TabsContent>
          </Tabs>

          <div className="mt-5">
            <LandlordCard data={found} />
          </div>

          <TakeAction />
        </>
      )}
    </AppShell>
  );
}

function NotFoundState({ query, onReset }: { query: string; onReset: () => void }) {
  return (
    <Card className="pop-pink mb-5">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning-foreground" />
        <div className="flex-1">
          <h2 className="font-display text-lg leading-tight">We couldn't find that address</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            We couldn't find <strong className="text-foreground">{query}</strong> in the city's list of Hartford addresses.
            Check the spelling, or try just the street number and street name (e.g. "555 Main St").
          </p>
          <button
            onClick={onReset}
            className="pop-btn mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-pink px-5 py-3.5 font-display text-[15px] font-bold uppercase tracking-wide text-primary-foreground transition-transform active:scale-[0.99]"
          >
            <Search className="h-4 w-4" /> Try another address
          </button>
        </div>
      </div>
    </Card>
  );
}

type Severity = "good" | "watch" | "concern";

function ExpandableIndicator({
  value,
  label,
  sub,
  severity,
  pillText,
  defaultOpen = false,
  children,
}: {
  value: React.ReactNode;
  label: string;
  sub: string;
  severity: Severity;
  pillText?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Collapsible defaultOpen={defaultOpen} asChild>
      <Card className={`p-0 overflow-hidden ${severity === "concern" ? "pop-pink" : severity === "watch" ? "pop-orange" : "pop-cyan"}`}>
        <CollapsibleTrigger className="group flex w-full items-center gap-3 px-3 py-1 text-left sm:px-4 sm:py-1">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-1 sm:gap-2">
              <span className="font-display text-2xl leading-none text-foreground sm:text-3xl">{value}</span>
              <span className="text-xs font-semibold text-foreground sm:text-sm">{label}</span>
            </div>
            <p className="mt-0.5 text-[11px] leading-tight text-muted-foreground sm:text-xs">{sub}</p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <SeverityPill severity={severity}>{pillText ?? severity}</SeverityPill>
            <span className="flex items-center gap-0.5 text-[10px] font-medium text-muted-foreground/80">
              <span className="group-data-[state=open]:hidden">Expand</span>
              <span className="hidden group-data-[state=open]:inline">Collapse</span>
              <ChevronDown className="h-3 w-3 transition-transform group-data-[state=open]:rotate-180" />
            </span>
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="border-t border-border px-3 pb-2 pt-1.5 sm:px-4">{children}</div>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const recordCounts = (o: OtherAddress) =>
  o.violationsOpen || o.otherOpen || o.complaints12mo
    ? [
        o.violationsOpen ? plural(o.violationsOpen, "open code violation", "open code violations") : null,
        o.otherOpen ? plural(o.otherOpen, "other open case", "other open cases") : null,
        o.complaints12mo ? `${plural(o.complaints12mo, "complaint", "complaints")} to 311 in the last 12 months` : null,
      ].filter(Boolean).join(", ")
    : "Older records only";

const sharedRecordsText = (data: Found) =>
  `This property has more than one address. The city files ${data.hasRecords ? "some of its" : "its"} records under ${
    data.sameProperty?.length === 1 ? "another one" : "other ones"
  }.`;

const NO_RECORDS = "The city has no code enforcement cases or 311 requests on record for this address.";
const NOT_PROOF = "That doesn't mean the building has no problems. People may not have reported them.";

// What to know when an address has nothing on record, or when the city files
// some of the property's records under another of its addresses.
function RecordsNote({ data, onOpenAddress }: { data: Found; onOpenAddress: (address: string) => void }) {
  const [showAll, setShowAll] = useState(false);
  const others = data.sameProperty ?? [];
  if (data.hasRecords && others.length === 0) return null;
  const shown = showAll ? others : others.slice(0, 4);
  return (
    <Card className="pop-cyan">
      {!data.hasRecords && (
        <>
          <h2 className="font-display text-lg leading-tight">
            {others.length ? "Nothing filed under this address" : "Nothing on record here"}
          </h2>
          {others.length === 0 && (
            <p className="mt-1 text-sm text-card-foreground/80">
              {data.sameProperty ? `${NO_RECORDS} ${NOT_PROOF}` : NO_RECORDS} If something needs fixing, call <strong>311</strong>.
            </p>
          )}
        </>
      )}
      {others.length > 0 && (
        <>
          {data.hasRecords && <h2 className="font-display text-lg leading-tight">More records for this property</h2>}
          <p className="mt-1 text-sm text-card-foreground/80">
            {sharedRecordsText(data)} Tap {others.length === 1 ? "it" : "one"} to see its report.
          </p>
          <ul className="mt-3 space-y-2">
            {shown.map((o) => (
              <li key={o.address}>
                <button
                  type="button"
                  onClick={() => onOpenAddress(o.address)}
                  className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-border px-3 py-2 text-left"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-card-foreground">{o.address}</span>
                    <span className="block text-xs text-card-foreground/75">{recordCounts(o)}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-card-foreground/75" />
                </button>
              </li>
            ))}
          </ul>
          {others.length > shown.length && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="mt-2 min-h-11 text-sm font-semibold text-card-foreground underline underline-offset-2"
            >
              Show all {others.length}
            </button>
          )}
        </>
      )}
    </Card>
  );
}

// The line under the violation count: open cases that aren't confirmed, and closed ones.
const otherCasesText = (c: Found["counts"]) =>
  [
    c.otherOpen ? plural(c.otherOpen, "other open case", "other open cases") : null,
    `${plural(c.closed12mo, "case", "cases")} closed in last year`,
  ].filter(Boolean).join(" · ");

// What the counts mean, for the report and the printed page.
const caseCountNotes = (c: Found["counts"]) =>
  [
    "An open violation means the city's records show a violation, order, fine or lien here that isn't marked closed.",
    c.otherOpen ? "In other open cases, the city hasn't confirmed a violation." : null,
    c.noViolation12mo
      ? c.closed12mo === c.noViolation12mo
        ? `The city found no violation in ${c.closed12mo === 1 ? "the 1 case" : `all ${c.closed12mo} cases`} closed in the last year.`
        : `Of the ${c.closed12mo} cases closed in the last year, the city found no violation in ${c.noViolation12mo}.`
      : null,
  ].filter(Boolean).join(" ");

const caseSeverity = (c: Found["counts"]): Severity =>
  c.violationsOpen > 2 ? "concern" : c.violationsOpen > 0 || c.otherOpen > 0 ? "watch" : "good";

const RESULT_STYLE: Record<CaseResult, string> = {
  violation: "bg-destructive/15 text-destructive",
  checking: "bg-warning/20 text-foreground",
  fixed: "bg-success/15 text-success",
  no_violation: "bg-success/15 text-success",
  closed: "bg-muted text-muted-foreground",
  unknown: "bg-muted text-muted-foreground",
};

function DetailedReport({ data, onOpenAddress }: { data: Found; onOpenAddress: (address: string) => void }) {
  const c = data.counts;
  const ownerLabel = data.address.owner ?? "this owner";

  return (
    <div className="space-y-3">
      <RecordsNote data={data} onOpenAddress={onOpenAddress} />
      <ExpandableIndicator
        value={c.violationsOpen}
        label={c.violationsOpen === 1 ? "Open code violation" : "Open code violations"}
        sub={otherCasesText(c)}
        severity={caseSeverity(c)}
        pillText={c.violationsOpen === 0 && c.otherOpen > 0 ? "in review" : `${c.violationsOpen} open`}
      >
        <div className="mb-2 flex items-start gap-3">
          <FileWarning className="mt-0.5 h-5 w-5 text-warning-foreground" />
          <p className="text-sm text-muted-foreground">The newest cases in the City of Hartford's code enforcement records, with the city's result for each.</p>
        </div>
        {data.recentCases.length === 0 ? (
          <p className="py-3 text-sm text-muted-foreground">No code cases on record.</p>
        ) : (
          <ul className="divide-y divide-border">
            {data.recentCases.map((v, i) => (
              <li key={i} className="flex items-start justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium text-foreground">{v.description || "Code case"}</p>
                  <p className="text-xs text-muted-foreground">{v.date || "Date not recorded"}</p>
                </div>
                <span className={`max-w-[50%] shrink-0 rounded-xl px-2 py-0.5 text-right text-[11px] font-semibold ${RESULT_STYLE[v.result]}`}>
                  {v.status}
                </span>
              </li>
            ))}
          </ul>
        )}
        <PlainLanguage>
          {caseCountNotes(c)} Call <strong>311</strong> if something in your home needs fixing.
          {data.portfolio && (
            <> Across <strong>{data.portfolio.propertiesInHartford}</strong> Hartford {data.portfolio.propertiesInHartford === 1 ? "property" : "properties"}, {ownerLabel} has <strong>{data.portfolio.totalOpenViolations}</strong> open {data.portfolio.totalOpenViolations === 1 ? "violation" : "violations"} in total.</>
          )}
        </PlainLanguage>
      </ExpandableIndicator>

      <ExpandableIndicator
        value={c.complaints12mo}
        label={c.complaints12mo === 1 ? "311 complaint, last 12 months" : "311 complaints, last 12 months"}
        sub={c.topComplaintType ?? "None in the last 12 months"}
        severity={c.complaints12mo > 0 ? "watch" : "good"}
        pillText={data.hasRecords ? undefined : "none"}
      >
        <div className="mb-2 flex items-start gap-3">
          <Phone className="mt-0.5 h-5 w-5 text-primary" />
          <p className="text-sm text-muted-foreground">
            {c.topComplaintType ? <>Most reported in the last 12 months: {c.topComplaintType}</> : <>No 311 calls for this address in the last 12 months.</>}
          </p>
        </div>
        {data.recent311.length > 0 && (
          <ul className="space-y-2">
            {data.recent311.map((cc, i) => (
              <li key={i} className="flex items-center justify-between text-sm">
                <span className="text-foreground">{cc.type}</span>
                <span className="text-xs text-muted-foreground">{cc.date}</span>
              </li>
            ))}
          </ul>
        )}
        <PlainLanguage>
          {data.portfolio ? (
            <>Across all <strong>{data.portfolio.propertiesInHartford}</strong> Hartford properties owned by {ownerLabel}, residents and neighbors have filed <strong>{data.portfolio.totalComplaints12mo}</strong> 311 complaints in the last 12 months.</>
          ) : (
            <>311 is the city's non-emergency line for issues like trash, rats, broken streetlights, and parking.</>
          )}
        </PlainLanguage>
      </ExpandableIndicator>
    </div>
  );
}

function PrintReport({ data }: { data: Found }) {
  const c = data.counts;
  const owner = data.address.owner ?? "Not on record";

  const handlePrint = async () => {
    const shareUrl = `${window.location.origin}/home?address=${encodeURIComponent(data.address.display)}`;
    let qrDataUrl = "";
    try {
      const QRCode = (await import("qrcode")).default;
      qrDataUrl = await QRCode.toDataURL(shareUrl, { margin: 1, width: 240, color: { dark: "#14213d", light: "#ffffff" } });
    } catch {}
    const others = data.sameProperty ?? [];
    const recordsNote = others.length
      ? `<div class="plain">${sharedRecordsText(data)} Records are under: ${others
          .slice(0, 8)
          .map((o) => `${escapeHtml(o.address)} (${escapeHtml(recordCounts(o).toLowerCase())})`)
          .join("; ")}${others.length > 8 ? `; and ${others.length - 8} more` : ""}.</div>`
      : data.hasRecords
        ? ""
        : `<div class="plain">${NO_RECORDS} ${data.sameProperty ? NOT_PROOF : ""}</div>`;
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Wake Up Hartford — ${escapeHtml(data.address.display)}</title>
<style>
  @page { size: letter; margin: 0.6in; }
  * { box-sizing: border-box; }
  body { font-family: Georgia, 'Times New Roman', serif; color: #14213d; margin: 0; line-height: 1.45; }
  .eyebrow { font-family: Arial, sans-serif; font-size: 10px; letter-spacing: 0.18em; text-transform: uppercase; color: #b8860b; margin: 0 0 6px; }
  h1 { font-size: 26px; margin: 0 0 4px; }
  h2 { font-size: 16px; margin: 18px 0 8px; border-bottom: 1px solid #d6cfc1; padding-bottom: 4px; }
  .sub { font-family: Arial, sans-serif; font-size: 12px; color: #555; margin: 0 0 14px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 8px; }
  .card { border: 1px solid #d6cfc1; border-radius: 8px; padding: 10px 12px; }
  .card .label { font-family: Arial, sans-serif; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #555; }
  .card .num { font-size: 28px; font-weight: bold; margin: 4px 0 2px; }
  .card .note { font-family: Arial, sans-serif; font-size: 11px; color: #555; }
  .pill { display: inline-block; font-family: Arial, sans-serif; font-size: 9px; padding: 2px 7px; border-radius: 99px; text-transform: uppercase; letter-spacing: 0.08em; font-weight: bold; }
  .good { background:#e6f4ea; color:#1e6b3a; } .watch{ background:#fff4d6; color:#7a5a00; } .concern{ background:#fde2e1; color:#a11d1d; }
  table { width:100%; border-collapse: collapse; font-family: Arial, sans-serif; font-size: 12px; margin-top: 6px; }
  th, td { text-align:left; padding: 6px 4px; border-bottom: 1px solid #ece7da; }
  th { color:#555; font-weight: 600; font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; }
  .meta { font-family: Arial, sans-serif; font-size: 11px; color:#555; }
  footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid #d6cfc1; font-family: Arial, sans-serif; font-size: 10px; color:#555; display:flex; justify-content:space-between; }
  .plain { background:#f5efe2; border-radius:6px; padding:8px 10px; font-family: Arial, sans-serif; font-size: 11px; margin-top: 8px; }
  .header { display:flex; gap: 16px; align-items: flex-start; justify-content: space-between; }
  .header .titles { flex: 1; min-width: 0; }
  .qr { text-align:center; font-family: Arial, sans-serif; font-size: 9px; color:#555; line-height:1.3; }
  .qr img { display:block; width: 96px; height: 96px; }
  .qr .label { margin-top: 4px; max-width: 96px; word-break: break-all; }
</style></head><body>
  <div class="header">
    <div class="titles">
      <p class="eyebrow">Wake Up Hartford · Greater Hartford Branch NAACP</p>
      <h1>${escapeHtml(data.address.display)}</h1>
      <p class="sub">Hartford, CT · Owner: ${escapeHtml(owner)} · ${escapeHtml(buildingFacts(data))}</p>
    </div>
    ${qrDataUrl ? `<div class="qr"><img src="${qrDataUrl}" alt="QR code to view this report online"><div>Scan to view<br>or share</div></div>` : ""}
  </div>

  <h2>Report Card</h2>
  <div class="grid">
    <div class="card"><span class="pill ${caseSeverity(c)}">Open code violations</span><div class="num">${c.violationsOpen}</div><div class="note">${otherCasesText(c)}</div></div>
    <div class="card"><span class="pill ${c.complaints12mo > 0 ? "watch" : "good"}">311 complaints</span><div class="num">${c.complaints12mo}</div><div class="note">${escapeHtml(c.topComplaintType ?? "no top category")}</div></div>
  </div>

  ${recordsNote}
  <h2>Code cases</h2>
  <p class="meta">The newest cases in the City of Hartford's code enforcement records, with the city's result for each.</p>
  ${data.recentCases.length === 0
    ? `<p class="meta">No code cases on record.</p>`
    : `<table><thead><tr><th>Date</th><th>Case</th><th>City's result</th></tr></thead><tbody>
        ${data.recentCases.map(v => `<tr><td>${escapeHtml(v.date)}</td><td>${escapeHtml(v.description)}</td><td>${escapeHtml(v.status)}</td></tr>`).join("")}
      </tbody></table>`}
  <div class="plain">${caseCountNotes(c)} Call <strong>311</strong> if something in your home needs fixing.</div>

  <h2>311 complaints</h2>
  <p class="meta">${c.topComplaintType ? `Most reported: ${escapeHtml(c.topComplaintType)} · ` : ""}${c.complaints12mo} total in last 12 months.</p>
  ${data.recent311.length === 0
    ? `<p class="meta">No recent 311 calls on record.</p>`
    : `<table><thead><tr><th>Date</th><th>Type</th></tr></thead><tbody>
        ${data.recent311.map(cc => `<tr><td>${escapeHtml(cc.date)}</td><td>${escapeHtml(cc.type)}</td></tr>`).join("")}
      </tbody></table>`}

  <footer><span>${escapeHtml(shareUrl)}</span><span>Generated ${new Date().toLocaleDateString()}</span></footer>
  <script>window.onload = () => { window.print(); };</script>
</body></html>`;
    const w = window.open("", "_blank");
    if (!w) { alert("Please allow pop-ups to print this report."); return; }
    w.document.open();
    w.document.write(html);
    w.document.close();
  };

  return (
    <div className="space-y-4">
      <Card className="pop-purple">
        <div className="flex items-start gap-3">
          <Printer className="mt-0.5 h-5 w-5 text-primary" />
          <div className="flex-1">
            <h2 className="font-display text-xl leading-tight">Printable PDF report</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              A one-page summary with the report card on top and details below — perfect for handing to a neighbor, landlord, or city council member.
            </p>
          </div>
        </div>
        <button
          onClick={handlePrint}
          className="pop-btn mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-pink px-5 py-3.5 font-display text-[15px] font-bold uppercase tracking-wide text-primary-foreground transition-transform active:scale-[0.99]"
        >
          <Printer className="h-4 w-4" /> Open print preview
        </button>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          In the print dialog, choose <strong>Save as PDF</strong> to download a copy.
        </p>
      </Card>

      <div className="pop-card pop-orange rounded-2xl bg-card p-5 text-card-foreground">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-card-foreground/70">Preview</p>
        <h3 className="mt-2 font-display text-lg">{data.address.display}</h3>
        <p className="text-xs text-card-foreground/70">Hartford, CT · Owner: {owner}</p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-md border border-border p-2"><div className="text-card-foreground/70">Open code violations</div><div className="font-display text-2xl">{c.violationsOpen}</div></div>
          <div className="rounded-md border border-border p-2"><div className="text-card-foreground/70">311 complaints</div><div className="font-display text-2xl">{c.complaints12mo}</div></div>
        </div>
      </div>
    </div>
  );
}

// "Built 1983 · Condominium, 7 units, several owners", or a fallback when the
// address isn't matched to the city's property records.
function buildingFacts(data: Found): string {
  const b = data.building;
  if (!b || (!b.yearBuilt && !b.units)) return "Year built and unit count not available";
  const units = b.units ? `${b.units} ${b.units === 1 ? "unit" : "units"}` : null;
  const shape = b.isCondo
    ? ["Condominium", units, b.ownerCount > 1 ? "several owners" : null].filter(Boolean).join(", ")
    : units;
  return [b.yearBuilt ? `Built ${b.yearBuilt}` : null, shape].filter(Boolean).join(" · ");
}

function LandlordCard({ data }: { data: Found }) {
  const { owner, ownerSource, ownerMailingAddress, ownerIsOrganization, showLandlordContact } = data.address;
  const p = data.portfolio;
  const severalOwners = (data.building?.ownerCount ?? 0) > 1;
  return (
    <Card className="pop-purple mb-5">
      <div className="flex items-start gap-3">
        <Building2 className="mt-0.5 h-5 w-5 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{showLandlordContact ? "Owner / Landlord" : "Owner"}</p>
          <h2 className="font-display text-lg leading-tight">{owner ?? "Not on record"}</h2>
          {owner && ownerSource && (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {ownerSource === "assessor" ? "From the city's property records" : "From the city's code enforcement records"}
            </p>
          )}
          {severalOwners && (
            <p className="mt-1.5 text-xs text-muted-foreground">
              The homes in this building have different owners. Check your lease for your landlord's name.
            </p>
          )}

          {ownerMailingAddress && (
            <div className="mt-3 text-sm">
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <span>
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Owner's mailing address</span>
                  {ownerMailingAddress}
                </span>
              </p>
            </div>
          )}

          {p && (
            <div className="mt-4 rounded-xl border border-pop-border/25 bg-step-surface p-3">
              <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-step-surface-muted">
                <Briefcase className="h-3.5 w-3.5" /> This owner's full Hartford portfolio
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                <PortfolioStat value={p.propertiesInHartford} label={p.propertiesInHartford === 1 ? "property" : "properties"} />
                <PortfolioStat value={p.totalOpenViolations} label={p.totalOpenViolations === 1 ? "open code violation" : "open code violations"} />
                <PortfolioStat value={p.totalComplaints12mo} label={p.totalComplaints12mo === 1 ? "311 complaint, last yr" : "311 complaints, last yr"} />
                {p.totalUnits ? <PortfolioStat value={p.totalUnits} label={p.totalUnits === 1 ? "total unit" : "total units"} /> : <PortfolioStatNA label="total units" />}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Counts every Hartford property in the city's records with this exact owner name. A property with several addresses counts once.</p>
            </div>
          )}

          {/* Companies and organizations only, so we don't send people to look up a neighbor who owns their home. */}
          {owner && ownerIsOrganization && !severalOwners && (
            <OwnershipExplorerLink address={data.address.display} />
          )}

          {showLandlordContact && (
            <>
              <Link
                to="/landlord-letter"
                className="pop-btn mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-pink px-5 py-3.5 font-display text-[15px] font-bold uppercase tracking-wide text-primary-foreground transition-transform active:scale-[0.99]"
              >
                <Mail className="h-4 w-4" />
                Write a Letter of Complaint to your Landlord
              </Link>
              <p className="mt-2 text-center text-xs text-muted-foreground">
                Neighbors dealing with the same problems? Share this report with them, and write to the landlord together.
              </p>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}

// Opens the building in CTData's tool, or its street when we can't find the
// building there.
function OwnershipExplorerLink({ address }: { address: string }) {
  const findBuilding = useServerFn(findExplorerBuilding);
  const { data: listing, isPending } = useQuery({
    queryKey: ["explorer-building", address],
    queryFn: () => findBuilding({ data: { address } }),
    staleTime: 60 * 60_000,
    retry: false,
  });
  return (
    <div className="mt-4">
      <h3 className="font-display text-base leading-tight">Who's really behind this owner?</h3>
      <p className="mt-1 text-sm text-card-foreground/80">
        Landlords often own buildings through companies. CTData's free tool looks for the people behind them and other properties they may own.
      </p>
      <a
        href={listing ? explorerBuildingUrl(listing) : explorerStreetUrl(address)}
        target="_blank"
        rel="noopener noreferrer"
        className="pop-btn mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-card px-5 py-2.5 text-[15px] font-semibold text-card-foreground"
      >
        See who's behind it <NewPageIcon className="h-4 w-4" />
      </a>
      <p className="mt-2 text-xs text-card-foreground/75">
        {isPending
          ? "Opens CTData's website."
          : listing
            ? `Opens CTData's page for this building, listed there as ${listing}.`
            : "Opens CTData's page for this street. Find the building in the list and tap it. It may be under a range, like 106-108."}{" "}
        Some matches are best guesses, so check before you act on them.
      </p>
    </div>
  );
}

function PortfolioStat({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-md bg-card px-2.5 py-2">
      <div className="font-display text-xl leading-none text-foreground">{value}</div>
      <div className="mt-1 text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}

function PortfolioStatNA({ label }: { label: string }) {
  return (
    <div className="rounded-md bg-card px-2.5 py-2">
      <div className="text-[11px] italic text-muted-foreground/70">Not available</div>
      <div className="mt-1 text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]!));
}

function TakeAction() {
  return (
    <div className="pop-card pop-orange mt-8 overflow-hidden rounded-2xl bg-card p-5 text-card-foreground">
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-[1.5px] border-pop-border bg-gold text-gold-foreground">
          <Megaphone className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <h3 className="font-display text-xl leading-tight">Ready to do something?</h3>
          <p className="mt-1 text-sm text-card-foreground/80">
            Report a problem, get free legal help, or join your neighbors at Unity Plaza.
          </p>
          <Link to="/home-actions" className="pop-btn mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-pink px-5 py-3.5 font-display text-[16px] font-bold uppercase tracking-wide text-primary-foreground transition-transform active:scale-[0.99]">
            Take action
            <ArrowRight className="h-5 w-5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

function PlainLanguage({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-4 rounded-xl border border-border bg-gold/12 p-3.5 text-sm leading-relaxed text-card-foreground">
      {children}
    </div>
  );
}
