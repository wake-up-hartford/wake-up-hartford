import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { siteUrl } from "@/lib/site";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, TrendingUp, DollarSign, Home as HomeIcon, Printer, Share2, Play, MapPin, Search, Loader2, Megaphone, ArrowRight, ShieldCheck, AlertTriangle, AlertOctagon, Minus, Mail, MessageSquare } from "lucide-react";

type SeverityIconProps = { severity: Indicator["severity"] | null; className?: string };
function SeverityIcon({ severity, className = "h-5 w-5" }: SeverityIconProps) {
  if (severity === "good") return <ShieldCheck className={className} aria-label="On par or better than CT" />;
  if (severity === "watch") return <AlertTriangle className={className} aria-label="Worth watching" />;
  if (severity === "concern") return <AlertOctagon className={className} aria-label="Concern" />;
  return <Minus className={className} aria-label="Neutral" />;
}
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { BackLink } from "@/components/BackLink";
import { AppShell, Card } from "@/components/AppShell";
import { ScriptWord } from "@/components/ScriptWord";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { useStoredAddress } from "@/lib/address-store";
import { buildNeighborhoodIndicators, DATA_SOURCE_LABEL, type Indicator } from "@/lib/neighborhood-indicators";
import { geocodeAddressToNeighborhood } from "@/lib/neighborhood-lookup.functions";
import { suggestHartfordAddresses } from "@/lib/address-lookup.functions";
import { TractStoryDialog } from "@/components/TractStoryDialog";
import { shareOrCopy } from "@/lib/share";
import { NEIGHBORHOOD_NAMES } from "@/data/hartford-neighborhood-data";
import { trackEvent } from "@/lib/track-event";

const HartfordNeighborhoodMap = lazy(() => import("@/components/HartfordNeighborhoodMap"));

// The open report's neighborhood is in the web address, so links and the
// browser's Back button return to it.
const search = z.object({
  neighborhood: fallback(z.string().optional(), undefined),
});

// The city and state rows are there to compare with, not to open.
const REPORT_NEIGHBORHOODS = new Set(NEIGHBORHOOD_NAMES.filter((n) => n !== "Hartford" && n !== "Connecticut"));

export const Route = createFileRoute("/neighborhood")({
  validateSearch: zodValidator(search),
  head: () => ({
    meta: [
      { title: "Your Neighborhood — Wake Up Hartford" },
      { name: "description", content: "A plain-language report card for each of Hartford's 17 neighborhoods." },
      { property: "og:title", content: "Your Neighborhood — Wake Up Hartford" },
      { property: "og:description", content: "A plain-language report card for each of Hartford's 17 neighborhoods." },
      { property: "og:url", content: siteUrl("/neighborhood") },
      { property: "og:image", content: siteUrl("/og-image.jpg") },
    ],
    links: [
      { rel: "canonical", href: siteUrl("/neighborhood") },
    ],
  }),
  component: NeighborhoodPage,
});

type Neighborhood = { name: string };
type PickedNeighborhood = Neighborhood & { address: string };

function NeighborhoodPage() {
  const { save } = useStoredAddress();
  const { neighborhood } = Route.useSearch();
  const nav = useNavigate();
  const place = useMemo<Neighborhood | null>(
    () => (neighborhood && REPORT_NEIGHBORHOODS.has(neighborhood) ? { name: neighborhood } : null),
    [neighborhood],
  );
  const chooseAnother = () => void nav({ to: "/neighborhood", search: {} });

  const result = useMemo(
    () => (place ? buildNeighborhoodIndicators(place.name) : null),
    [place],
  );

  const handleResolved = (n: PickedNeighborhood) => {
    void nav({ to: "/neighborhood", search: { neighborhood: n.name } });
    save(n.address);
  };

  const indicators = result?.indicators ?? [];

  return (
    <AppShell>
      <div className="mb-4 flex items-center gap-4">
        {place ? (
          <button
            type="button"
            onClick={chooseAnother}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4" /> Choose another neighborhood
          </button>
        ) : (
          <BackLink to="/dashboard" className="" />
        )}
      </div>


      {!place && (
        <>
          <h1 className="font-display text-3xl font-extrabold uppercase leading-none tracking-tight sm:text-4xl">
            Learn About Your
            <span className="block font-script text-4xl normal-case leading-none text-pink sm:text-5xl">
              <ScriptWord>Neighborhood</ScriptWord>
            </span>
          </h1>
          <p className="mt-3 text-[13px] leading-snug text-foreground/80">
            <strong className="font-semibold text-foreground">Where a child lives shouldn't decide their future. See what your neighborhood is up against.</strong> Compare income, rent, health care and schooling with the state average. Data from the CT Data Collaborative.
          </p>
          <div id="neighborhood-lookup">
            <Card className="pop-orange mb-5 mt-6">
              <Tabs defaultValue="address">
                <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-full border-[1.5px] border-pop-border bg-step-surface p-1">
                  <TabsTrigger value="address" className="rounded-full py-1.5 text-xs font-semibold uppercase tracking-wide text-step-surface-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Enter Address</TabsTrigger>
                  <TabsTrigger value="map" className="rounded-full py-1.5 text-xs font-semibold uppercase tracking-wide text-step-surface-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Click from Map</TabsTrigger>
                </TabsList>
                <TabsContent value="map" className="mt-3">
                  <Suspense fallback={<div className="flex h-[320px] items-center justify-center rounded-xl bg-step-surface text-sm text-step-surface-muted">Loading map…</div>}>
                    <HartfordNeighborhoodMap selectedNeighborhood={null} onSelect={(n) => { trackEvent("neighborhood_map_click", { neighborhood: n.name }); handleResolved(n); }} />
                  </Suspense>
                </TabsContent>
                <TabsContent value="address" className="mt-3">
                  <NeighborhoodLookup onResolved={(n) => { trackEvent("neighborhood_address_submit", { neighborhood: n.name }); handleResolved(n); }} />
                </TabsContent>
              </Tabs>
            </Card>
          </div>

        </>
      )}


      {place && (
        <>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Hartford neighborhood</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold uppercase leading-none tracking-tight text-foreground sm:text-4xl">{place.name}</h1>
          <p className="mt-2 text-[13px] leading-snug text-foreground/80">How {place.name} compares with Connecticut. Red marks show where it's been left behind, not where its people fell short. Data: CT Data Collaborative, 2024 Census estimates.</p>


          {indicators.length > 0 && (
            <TractStoryDialog
              neighborhood={place.name}
              indicators={indicators}
              stateFips="09"
            />

          )}

          {result?.error && (
            <Card className="pop-pink mb-4 mt-4">
              <p className="text-sm text-destructive">{result.error}</p>
            </Card>
          )}

          <Tabs defaultValue="story" className="mt-5 w-full">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">3 ways to view Neighborhood data</p>
            <TabsList className="grid h-auto w-full grid-cols-3 gap-1 rounded-full border-[1.5px] border-pop-border bg-step-surface p-1">
              <TabsTrigger value="story" className="rounded-full py-1.5 text-[11px] font-semibold uppercase tracking-wide text-step-surface-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Report Card</TabsTrigger>
              <TabsTrigger value="share" className="rounded-full py-1.5 text-[11px] font-semibold uppercase tracking-wide text-step-surface-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Share</TabsTrigger>
              <TabsTrigger value="print" className="rounded-full py-1.5 text-[11px] font-semibold uppercase tracking-wide text-step-surface-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Print</TabsTrigger>
            </TabsList>

            <TabsContent value="story" className="mt-4">
              <NeighborhoodDetailed indicators={indicators} loading={false} />
            </TabsContent>
            <TabsContent value="share" className="mt-4">
              <NeighborhoodShare place={place} indicators={indicators} />
            </TabsContent>
            <TabsContent value="print" className="mt-4">
              <NeighborhoodPrint place={place} indicators={indicators} />
            </TabsContent>
          </Tabs>

          <TakeAction place={place} />

          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={chooseAnother}
              className="pop-btn inline-flex items-center gap-2 rounded-full bg-card px-4 py-2.5 text-sm font-semibold text-card-foreground"
            >
              <MapPin className="h-4 w-4" /> Choose another neighborhood
            </button>
          </div>
        </>

      )}
    </AppShell>
  );
}






function cardStyle(s: Indicator["severity"]): { className: string; style?: React.CSSProperties } {
  if (s === "good") return { className: "bg-success border-success text-success-foreground" };
  if (s === "watch") return { className: "bg-warning border-warning text-warning-foreground" };
  if (s === "concern") return {
    className: "border-transparent text-white",
    style: { backgroundColor: "oklch(0.5 0.24 27)" },
  };
  return {
    className: "border-transparent text-white",
    style: { backgroundColor: "oklch(0.5 0.02 280)" },
  };
}

function SeverityLegend() {
  const items = [
    { dot: "bg-success", label: "Green", desc: "On par with or better than CT average" },
    { dot: "bg-warning", label: "Yellow", desc: "Worth watching — somewhat worse than the CT average, or too close to be sure" },
    { dot: "bg-destructive", label: "Red", desc: "Concern — clearly worse than the CT average" },
    { dot: "bg-muted-foreground/60", label: "Gray", desc: "For information only — not rated" },
  ];
  return (
    <Card className="pop-cyan">
      <h3 className="mb-2 font-display text-base text-card-foreground">What the colors mean</h3>
      <ul className="space-y-1.5">
        {items.map((i) => (
          <li key={i.label} className="flex items-start gap-2 text-xs">
            <span className={`mt-1 h-3 w-3 shrink-0 rounded-full ${i.dot}`} />
            <span className="text-card-foreground"><strong>{i.label}:</strong> <span className="text-muted-foreground">{i.desc}</span></span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function NeighborhoodDetailed({ indicators, loading }: { indicators: Indicator[]; loading: boolean }) {
  if (loading) return <Card><p className="py-4 text-sm text-muted-foreground">Loading…</p></Card>;
  return (
    <div className="space-y-4">
      <SeverityLegend />
      {indicators.map((ind) => {
        const cs = cardStyle(ind.severity);
        return (
        <div key={ind.key} className={`rounded-lg border p-4 shadow-sm ${cs.className}`} style={cs.style}>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              {ind.key !== "population" && (
                <SeverityIcon severity={ind.severity} className="h-5 w-5 self-center shrink-0" />
              )}
              <span className="font-display text-2xl leading-none">{ind.value}</span>
              <h3 className="font-display text-lg leading-tight">{ind.label}</h3>
            </div>
            <p className="mt-1 text-sm opacity-90">{ind.note}</p>
            {ind.stateAverage && (
              <p className="mt-2 text-xs font-semibold">{ind.stateAverage.label}</p>
            )}
          </div>
        </div>
        );
      })}
      <Card className="pop-purple">
        <h3 className="mb-2 font-display text-lg text-card-foreground">Where data comes from</h3>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Numbers are supplied by the CT Data Collaborative, who aggregate the US Census Bureau's American Community Survey (ACS 5-year, 2024) to Hartford's 17 neighborhoods. Comparisons are against the Connecticut statewide figure.
          These are survey estimates, so they have a margin of error. We say a rate or share is higher or lower than Connecticut's, or mark it red, only when the gap is bigger than that margin. Neighborhood income is a range and comes without one.
          "Watch" or "Concern" doesn't mean a neighborhood is bad — it flags something worth knowing about and
          talking through on Wake Up Wednesday.
        </p>
      </Card>
    </div>
  );
}

function slideBg(s: Indicator["severity"] | null): React.CSSProperties {
  if (s === "good") return { background: "linear-gradient(135deg, oklch(0.45 0.13 155), oklch(0.38 0.11 155))" };
  if (s === "watch") return { background: "linear-gradient(135deg, oklch(0.55 0.14 70), oklch(0.45 0.12 65))" };
  if (s === "concern") return { background: "linear-gradient(135deg, oklch(0.45 0.18 27), oklch(0.38 0.16 25))" };
  return {};
}

function NeighborhoodShare({ place, indicators }: { place: Neighborhood; indicators: Indicator[] }) {
  const slides = [
    { eyebrow: "Wake Up Hartford", title: `See the story of ${place.name}, told in data.`, body: "Hartford, Connecticut", compare: null as string | null, severity: null as Indicator["severity"] | null },
    ...indicators.map((ind) => ({
      eyebrow: ind.label,
      title: ind.value,
      body: ind.note,
      compare: ind.stateAverage?.label ?? null,
      severity: ind.key === "population" ? null : ind.severity,
    })),
  ];
  const [i, setI] = useState(0);
  const slide = slides[i] ?? slides[0];
  const [shareStatus, setShareStatus] = useState<null | "copied" | "error">(null);

  const handleShare = async () => {
    const concerns = indicators.filter((c) => c.severity === "concern").map((c) => c.label).join(", ");
    const text = `${place.name} — ${concerns ? `concerns: ${concerns}.` : "neighborhood report card."} See more on Wake Up Hartford.`;
    const result = await shareOrCopy({ title: "Wake Up Hartford", text });
    if (result) {
      setShareStatus(result);
      setTimeout(() => setShareStatus(null), 2500);
    }
  };

  const tintStyle = slideBg(slide.severity);
  const hasTint = Boolean(slide.severity);

  return (
    <div className="space-y-3">
      <div
        className={`pop-card pop-pink aspect-square overflow-hidden rounded-2xl p-6 ${hasTint ? "text-primary-foreground" : "bg-gradient-to-br from-primary to-primary/80 text-primary-foreground"}`}
        style={tintStyle}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] opacity-70">
            <span>{slide.eyebrow}</span>
            <span>{i + 1} / {slides.length}</span>
          </div>
          <div className="flex flex-1 flex-col justify-center min-h-0 overflow-hidden">
            {slide.severity && (
              <SeverityIcon severity={slide.severity} className="mb-2 h-8 w-8 opacity-90" />
            )}
            <p className="font-display text-3xl leading-tight break-words sm:text-4xl">{slide.title}</p>
            <p className="mt-3 text-sm leading-relaxed opacity-90 break-words sm:text-base">{slide.body}</p>
            {slide.compare && (
              <p className="mt-3 inline-flex items-center gap-1.5 self-start rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold leading-snug break-words sm:text-sm">
                {slide.severity && <SeverityIcon severity={slide.severity} className="h-3.5 w-3.5 shrink-0" />}
                <span className="break-words">{slide.compare}</span>
              </p>
            )}
          </div>
          <p className="text-[10px] uppercase tracking-wider opacity-60">naacp greater hartford · wake up hartford</p>
        </div>
      </div>



      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label="Previous slide"
          onClick={() => setI((x) => (x - 1 + slides.length) % slides.length)}
          className="pop-btn inline-flex min-h-11 items-center gap-1.5 rounded-full bg-card px-4 py-2 text-sm font-semibold text-card-foreground"
        >
          <Play className="h-3.5 w-3.5 rotate-180" /> Prev
        </button>
        <button
          type="button"
          aria-label="Next slide"
          onClick={() => setI((x) => (x + 1) % slides.length)}
          className="pop-btn inline-flex min-h-11 items-center gap-1.5 rounded-full bg-card px-4 py-2 text-sm font-semibold text-card-foreground"
        >
          <Play className="h-3.5 w-3.5" /> Next
        </button>
      </div>

      {(() => {
        const concerns = indicators.filter((c) => c.severity === "concern").map((c) => c.label).join(", ");
        const text = `${place.name} — ${concerns ? `concerns: ${concerns}.` : "neighborhood report card."} See more on Wake Up Hartford.`;
        const url = typeof window !== "undefined" ? window.location.href : "";
        const payload = `${text}\n${url}`;
        const sms = `sms:?&body=${encodeURIComponent(payload)}`;
        const mailto = `mailto:?subject=${encodeURIComponent("Wake Up Hartford — " + place.name)}&body=${encodeURIComponent(payload)}`;
        return (
          <div className="grid grid-cols-2 gap-2">
            <a
              href={sms}
              className="pop-btn inline-flex items-center justify-center gap-2 rounded-full bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground"
            >
              <MessageSquare className="h-4 w-4" />
              Text this
            </a>
            <a
              href={mailto}
              className="pop-btn inline-flex items-center justify-center gap-2 rounded-full bg-gold px-4 py-3 text-sm font-semibold text-gold-foreground"
            >
              <Mail className="h-4 w-4" />
              Email this
            </a>
          </div>
        );
      })()}

      <Button onClick={handleShare} variant="outline" className="w-full" size="lg">
        <Share2 className="h-4 w-4" />
        {shareStatus === "copied" ? "Copied to clipboard!" : shareStatus === "error" ? "Couldn't copy — try selecting manually" : "More share options"}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        Auto-generated cards you can post to Instagram, Facebook, or send to a neighbor.
      </p>
    </div>
  );
}

function NeighborhoodPrint({ place, indicators }: { place: Neighborhood; indicators: Indicator[] }) {
  const handlePrint = async () => {
    const shareUrl = `${window.location.origin}/neighborhood`;
    let qrDataUrl = "";
    try {
      const QRCode = (await import("qrcode")).default;
      qrDataUrl = await QRCode.toDataURL(shareUrl, { margin: 1, width: 240, color: { dark: "#14213d", light: "#ffffff" } });
    } catch {}
    const rows = indicators
      .map(
        (ind) =>
          `<tr><td><strong>${escapeHtml(ind.value)}</strong></td><td>${escapeHtml(ind.label)}</td><td>${escapeHtml(ind.note)}</td><td><span class="pill ${ind.severity}">${ind.severity}</span></td></tr>`,
      )
      .join("");
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Wake Up Hartford — ${escapeHtml(place.name)}</title>
<style>
  @page { size: letter; margin: 0.6in; }
  * { box-sizing: border-box; }
  body { font-family: Georgia, 'Times New Roman', serif; color: #14213d; margin: 0; line-height: 1.45; }
  .eyebrow { font-family: Arial, sans-serif; font-size: 10px; letter-spacing: 0.18em; text-transform: uppercase; color: #b8860b; margin: 0 0 6px; }
  h1 { font-size: 26px; margin: 0 0 4px; }
  h2 { font-size: 16px; margin: 18px 0 8px; border-bottom: 1px solid #d6cfc1; padding-bottom: 4px; }
  .sub { font-family: Arial, sans-serif; font-size: 12px; color: #555; margin: 0 0 14px; }
  .pill { display: inline-block; font-family: Arial, sans-serif; font-size: 9px; padding: 2px 7px; border-radius: 99px; text-transform: uppercase; letter-spacing: 0.08em; font-weight: bold; }
  .good { background:#e6f4ea; color:#1e6b3a; } .watch{ background:#fff4d6; color:#7a5a00; } .concern{ background:#fde2e1; color:#a11d1d; } .neutral{ background:#eee; color:#444; }
  table { width:100%; border-collapse: collapse; font-family: Arial, sans-serif; font-size: 12px; margin-top: 6px; }
  th, td { text-align:left; padding: 8px 6px; border-bottom: 1px solid #ece7da; vertical-align: top; }
  th { color:#555; font-weight: 600; font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; }
  footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid #d6cfc1; font-family: Arial, sans-serif; font-size: 10px; color:#555; display:flex; justify-content:space-between; }
  .header { display:flex; gap: 16px; align-items: flex-start; justify-content: space-between; }
  .header .titles { flex: 1; min-width: 0; }
  .qr { text-align:center; font-family: Arial, sans-serif; font-size: 9px; color:#555; line-height:1.3; }
  .qr img { display:block; width: 96px; height: 96px; }
</style></head><body>
  <div class="header">
    <div class="titles">
      <p class="eyebrow">Wake Up Hartford · Greater Hartford Branch NAACP</p>
      <h1>${escapeHtml(place.name)}</h1>
      <p class="sub">Hartford, Connecticut</p>
    </div>
    ${qrDataUrl ? `<div class="qr"><img src="${qrDataUrl}" alt="QR code"><div>Scan to view<br>or share</div></div>` : ""}
  </div>

  <h2>Indicators</h2>
  <table><thead><tr><th>Value</th><th>Indicator</th><th>What it means</th><th>Status</th></tr></thead><tbody>
    ${rows}
  </tbody></table>

  <p style="font-family: Arial, sans-serif; font-size: 10px; color:#555; margin-top: 10px;">
    Source: ${escapeHtml(DATA_SOURCE_LABEL)}.
  </p>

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
            <h2 className="font-display text-xl leading-tight text-card-foreground">Printable PDF report</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              A one-page neighborhood summary — perfect for handing to a neighbor, council member, or community meeting.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handlePrint}
          disabled={indicators.length === 0}
          className="pop-btn mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-pink px-5 py-3.5 font-display text-[15px] font-bold uppercase tracking-wide text-primary-foreground transition-transform active:scale-[0.99] disabled:opacity-60"
        >
          <Printer className="h-4 w-4" /> Open print preview
        </button>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          In the print dialog, choose <strong>Save as PDF</strong> to download a copy.
        </p>
      </Card>

      <Card className="pop-orange">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Preview</p>
        <h3 className="mt-2 font-display text-lg text-card-foreground">{place.name}</h3>
        <p className="text-xs text-muted-foreground">Hartford, Connecticut</p>
        <ul className="mt-3 space-y-1.5 text-xs">
          {indicators.map((ind) => (
            <li key={ind.key} className="flex items-center justify-between gap-2 text-card-foreground">
              <span><strong>{ind.value}</strong> · {ind.label}</span>
              <span className="text-muted-foreground capitalize">{ind.severity}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]!));
}

function NeighborhoodLookup({ onResolved }: { onResolved: (n: PickedNeighborhood) => void }) {
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("Hartford");
  const [state, setState] = useState("CT");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PickedNeighborhood | null>(null);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [debounced, setDebounced] = useState("");
  const lookupAddress = useServerFn(geocodeAddressToNeighborhood);
  const suggest = useServerFn(suggestHartfordAddresses);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(street), 180);
    return () => clearTimeout(t);
  }, [street]);

  const { data: suggestions = [] } = useQuery({
    queryKey: ["neighborhood-address-suggest", debounced],
    queryFn: () => suggest({ data: { query: debounced } }),
    enabled: suggestOpen && debounced.trim().length >= 2,
    staleTime: 30_000,
  });

  const canSubmit = street.trim().length > 2 && city.trim().length > 1 && state.trim().length >= 2;

  const runLookup = async (q: string) => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const resolved = await lookupAddress({ data: { address: q } });
      if (resolved.error || !resolved.neighborhood) {
        setError(resolved.error ?? "Couldn't find a Hartford neighborhood for that address.");
        return;
      }
      const picked: PickedNeighborhood = { name: resolved.neighborhood, address: resolved.address };
      setResult(picked);
      onResolved(picked);
    } catch {
      setError("Couldn't reach the address lookup service. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const pickSuggestion = async (s: { display: string; normalized: string }) => {
    setStreet(s.display);
    setCity((c) => c || "Hartford");
    setState((st) => st || "CT");
    setSuggestOpen(false);
    await runLookup(`${s.display}, Hartford, CT`);
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    await runLookup(`${street.trim()}, ${city.trim()}, ${state.trim().toUpperCase()}`);
  };

  return (
    <div id="census-lookup">
      <p className="mb-3 text-[12px] text-muted-foreground">
        Enter a real Hartford street address (no PO boxes, intersections, or place names).
      </p>

      <form onSubmit={handleLookup} className="flex flex-col gap-2">
        <label htmlFor="lookup-street" className="sr-only">Street address</label>
        <div className="relative">
          <input
            id="lookup-street"
            maxLength={120}
            type="text"
            value={street}
            onChange={(e) => { setStreet(e.target.value); setSuggestOpen(true); }}
            onFocus={() => setSuggestOpen(true)}
            onBlur={() => setTimeout(() => setSuggestOpen(false), 150)}
            placeholder="Street address (e.g. 1234 Main St)"
            autoComplete="off"
            role="combobox"
            aria-expanded={suggestOpen && suggestions.length > 0}
            aria-autocomplete="list"
            className="w-full rounded-full border-[1.5px] border-pop-border bg-step-resource px-4 py-3 text-[14px] text-step-resource-foreground placeholder:text-step-resource-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          {suggestOpen && suggestions.length > 0 && (
            <ul
              role="listbox"
              className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-xl border-[1.5px] border-pop-border bg-step-resource shadow-lg"
            >
              {suggestions.map((s) => (
                <li key={s.normalized}>
                  <button
                    type="button"
                    onMouseDown={(e) => { e.preventDefault(); pickSuggestion(s); }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-step-resource-foreground hover:bg-step-surface"
                  >
                    <MapPin className="h-4 w-4 shrink-0 text-step-resource-muted" />
                    <span className="truncate">{s.display}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex gap-2">
          <label htmlFor="lookup-city" className="sr-only">City</label>
          <input
            id="lookup-city"
            maxLength={60}
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City"
            autoComplete="address-level2"
            className="min-w-0 flex-1 rounded-full border-[1.5px] border-pop-border bg-step-resource px-4 py-2.5 text-[14px] text-step-resource-foreground placeholder:text-step-resource-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          <label htmlFor="lookup-state" className="sr-only">State</label>
          <input
            id="lookup-state"
            type="text"
            value={state}
            onChange={(e) => setState(e.target.value.slice(0, 2))}
            placeholder="ST"
            maxLength={2}
            autoComplete="address-level1"
            className="w-16 shrink-0 rounded-full border-[1.5px] border-pop-border bg-step-resource px-2 py-2.5 text-center text-[14px] uppercase text-step-resource-foreground placeholder:text-step-resource-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <button
          type="submit"
          disabled={loading || !canSubmit}
          className="pop-btn flex w-full items-center justify-center gap-2 rounded-full bg-pink px-5 py-3.5 font-display text-[15px] font-bold uppercase tracking-wide text-primary-foreground transition-transform active:scale-[0.99] disabled:cursor-not-allowed"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          {loading ? "Looking up…" : "Look up"}
        </button>
      </form>

      {error && (
        <p className="mt-3 rounded-lg bg-destructive/10 px-3 py-2 text-[12px] text-destructive">{error}</p>
      )}

      {result && (
        <div className="mt-3 rounded-xl border-[1.5px] border-pop-border bg-step-surface p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">Neighborhood</p>
          <p className="mt-1 font-display text-xl text-step-surface-foreground">{result.name}</p>
          <p className="mt-1 text-[12px] text-step-surface-muted">{result.address}</p>
        </div>
      )}

      <p className="mt-3 text-[10px] text-muted-foreground">
        Address lookup via the US Census Bureau Geocoder; neighborhood assignment via the CT Data Collaborative crosswalk.
      </p>
    </div>
  );
}

function Stat({ icon: Icon, label, value, small, loading }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; small?: boolean; loading?: boolean }) {
  return (
    <div
      className="rounded-xl border border-border bg-card p-2.5 sm:p-3"
      style={{
        ["--foreground" as string]: "var(--card-foreground)",
        ["--muted-foreground" as string]: "oklch(0.45 0.04 290)",
        ["--border" as string]: "oklch(0.85 0.02 80)",
      }}
    >
      <Icon className="mb-1 h-3.5 w-3.5 text-gold sm:mb-1.5 sm:h-4 sm:w-4" />
      <p className={`font-display leading-tight text-card-foreground ${small ? "text-base" : "text-lg"} sm:${small ? "text-lg" : "text-xl"}`}>
        {loading ? "…" : value}
      </p>
      <p className="text-[10px] text-muted-foreground sm:text-[11px]">{label}</p>
    </div>
  );
}

function TakeAction({ place }: { place: Neighborhood }) {
  return (
    <div className="pop-card pop-orange mt-8 overflow-hidden rounded-2xl bg-card p-5 text-card-foreground">
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gold text-gold-foreground">
          <Megaphone className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <h3 className="font-display text-xl leading-tight">Ready to do something?</h3>
          <p className="mt-1 text-sm text-card-foreground/80">
            Find help, email your rep, or share this report — tailored to what this neighborhood needs most.
          </p>
          <Link
            to="/neighborhood-actions"
            search={{ neighborhood: place.name }}
            className="pop-btn mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-pink px-5 py-3.5 font-display text-[16px] font-bold uppercase tracking-wide text-primary-foreground transition-transform active:scale-[0.99]"
          >
            Take action
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
