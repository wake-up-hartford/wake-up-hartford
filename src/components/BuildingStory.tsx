import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Building2, ChevronDown, Loader2, Copy, Check } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { ListenButton } from "@/components/ListenButton";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/lib/language";

import { generateBuildingStory } from "@/lib/building-story.functions";
import { withSession } from "@/lib/track-event";
import type { LookupResult } from "@/lib/address-lookup.functions";

type Found = Extract<LookupResult, { status: "found" }>;

// An expandable card on Your Home. The AI writes the story the first time the
// card is opened, not before, since each story is a paid request.
export function BuildingStory({ data }: { data: Found }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [language] = useLanguage();

  const generate = withSession(useServerFn(generateBuildingStory));

  const mutation = useMutation({
    mutationFn: () =>
      generate({
        data: {
          address: data.address.display,
          landlord: data.address.owner,
          yearBuilt: data.building?.yearBuilt ?? null,
          units: data.building?.units ?? null,
          language,
          building: {
            openCodeViolations: data.counts.violationsOpen,
            otherOpenCases: data.counts.otherOpen,
            closedCases12mo: data.counts.closed12mo,
            noViolationCases12mo: data.counts.noViolation12mo,
            recentCases: data.recentCases.map(
              (v) => `${v.description}, opened ${v.date || "date not recorded"}, city's result: ${v.status}`,
            ),
            complaints311_12mo: data.counts.complaints12mo,
            topComplaintCategory: data.counts.topComplaintType,
            sameProperty: (data.sameProperty ?? []).slice(0, 6).map(
              (o) => `${o.address} (${o.violationsOpen} open code violations, ${o.otherOpen} other open cases, ${o.complaints12mo} complaints to 311 in the last 12 months)`,
            ),
          },
          landlordPortfolio: data.portfolio
            ? {
                propertiesInHartford: data.portfolio.propertiesInHartford,
                totalOpenCodeViolations: data.portfolio.totalOpenViolations,
                totalComplaints311_12mo: data.portfolio.totalComplaints12mo,
              }
            : null,
        },
      }),
  });

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next && !mutation.data && !mutation.isPending) mutation.mutate();
    if (!next) setCopied(false);
  };

  // Rewrite in the new language if the card is open.
  useEffect(() => {
    if (open) {
      mutation.reset();
      mutation.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  const handleCopy = async () => {
    if (!mutation.data?.story) return;
    await navigator.clipboard.writeText(mutation.data.story);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const tryAgain = (
    <Button
      size="sm"
      variant="outline"
      className="border-card-foreground/40 bg-card text-card-foreground"
      onClick={() => mutation.mutate()}
    >
      Try again
    </Button>
  );

  return (
    <Collapsible
      open={open}
      onOpenChange={handleOpenChange}
      className="pop-card pop-purple mb-5 bg-card text-card-foreground"
    >
      <CollapsibleTrigger className="group flex w-full items-center gap-3 px-4 py-3.5 text-left">
        <Building2 aria-hidden="true" className="h-5 w-5 shrink-0 text-primary-deep" />
        <span className="flex-1 font-display text-[15px] font-bold leading-snug">Read or Listen to This Building's Story</span>
        <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 transition-transform group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="border-t border-border px-4 pb-4 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {mutation.data?.story ? (
              <ListenButton
                text={mutation.data.story}
                language={language}
                className="pop-btn h-auto rounded-sm bg-pink px-4 py-2.5 text-sm font-bold text-primary-foreground hover:text-primary-foreground"
              />
            ) : (
              <span />
            )}
            <LanguageToggle />
          </div>

          {mutation.isPending && (
            <div className="flex flex-col items-center gap-3 py-10 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin" />
              <p className="text-sm">Writing the story…</p>
            </div>
          )}

          {mutation.isError && (
            <div className="space-y-3 py-6 text-center">
              <p className="text-sm text-destructive">Couldn't write the story.</p>
              {tryAgain}
            </div>
          )}

          {mutation.data?.error && (
            <div className="space-y-3 py-6 text-center">
              <p className="text-sm text-destructive">{mutation.data.error}</p>
              {tryAgain}
            </div>
          )}

          {mutation.data?.story && (
            <div lang={language} className="mt-4 space-y-3 text-[15px] leading-relaxed text-card-foreground/90">
              {mutation.data.story.split(/\n\n+/).map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
          )}

          <div className="mt-4 flex items-end justify-between gap-3 border-t border-border pt-3">
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Written by AI from the City of Hartford's code enforcement, 311 and property records. It may contain errors, so check before you quote it.
            </p>
            {mutation.data?.story && (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
              >
                {copied ? <Check aria-hidden="true" className="h-3.5 w-3.5" /> : <Copy aria-hidden="true" className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>
            )}
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
