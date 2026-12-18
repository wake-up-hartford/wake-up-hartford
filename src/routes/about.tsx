import { createFileRoute, Link, useLocation } from "@tanstack/react-router";
import { BackLink } from "@/components/BackLink";
import { AppShell } from "@/components/AppShell";
import { NewPageIcon } from "@/components/NewPageIcon";
import { OWNERSHIP_EXPLORER_URL } from "@/lib/ctdata-ownership";
import { NAVIGATOR_URL } from "@/lib/plan-types";
import { ChevronDown } from "lucide-react";
import { useState, useCallback, useEffect } from "react";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About This Tool — Wake Up Hartford" },
      { name: "description", content: "Learn about the Wake Up Hartford tool from the Greater Hartford Branch NAACP." },
      { property: "og:title", content: "About This Tool — Wake Up Hartford" },
      { property: "og:description", content: "Learn about the Wake Up Hartford tool from the Greater Hartford Branch NAACP." },
    ],
  }),
  component: AboutPage,
});

function CollapsibleSection({
  id,
  title,
  open,
  onOpenChange,
  children,
}: {
  id: string;
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <div id={id} className="scroll-mt-40">
      <Collapsible open={open} onOpenChange={onOpenChange}>
        <CollapsibleTrigger asChild>
          <button className="flex w-full items-center justify-between rounded-xl border border-border px-4 py-3 text-left transition-colors hover:bg-muted/20">
            <h2 className="font-display text-[16px] tracking-tight text-foreground">{title}</h2>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 ${open ? "rotate-180" : ""}`}
            />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="mt-2 space-y-3 rounded-xl border border-border/60 px-4 py-4 text-[15px] leading-relaxed text-foreground/80">
            {children}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}

function AboutPage() {
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});

  const handleOpenChange = useCallback((id: string, open: boolean) => {
    setOpenSections(open ? { [id]: true } : {});
  }, []);

  // Links like /about#data (from the footer) open that section and scroll to it.
  const hash = useLocation({ select: (l) => l.hash });
  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(hash);
    if (!el) return;
    setOpenSections({ [hash]: true });
    // Wait a moment so the router's own scroll-to-top doesn't undo this.
    const t = setTimeout(() => el.scrollIntoView({ block: "start" }), 300);
    return () => clearTimeout(t);
  }, [hash]);

  return (
    <AppShell>
      <BackLink />
      <h1 className="font-display text-3xl text-foreground">About This Tool</h1>
      <p className="mt-3 text-[15px] text-muted-foreground">
        <strong className="font-semibold text-foreground">Hartford's poorest neighborhoods didn't get that way by accident, and the people who live there deserve the facts.</strong> Wake Up Hartford is a free tool from the NAACP Greater Hartford Branch. It grew out of Wake Up Wednesday, our weekly tent at Unity Plaza.
      </p>

      <div className="mt-6 space-y-3">
        <CollapsibleSection id="what" title="What is this web tool?" open={!!openSections["what"]} onOpenChange={(open) => handleOpenChange("what", open)}>
          <p>
            Look up any Hartford address to see code violations, 311 complaints and who owns the building. Compare your neighborhood with the rest of Connecticut. Then answer a few questions to get a free 30-day plan, and find the people working to change these conditions.
          </p>
        </CollapsibleSection>

        <CollapsibleSection id="how" title="Why was it created?" open={!!openSections["how"]} onOpenChange={(open) => handleOpenChange("how", open)}>
          <p>
            Wake Up Hartford grew out of Wake Up Wednesday.<br />
            Wake Up Wednesday launched in August 2023 as a community response to a series of murders in North Hartford. Every Wednesday since, NAACP Greater Hartford Branch volunteers have set up a tent at Unity Plaza on Barbour Street — offering food, support, and direct assistance to residents week after week.
          </p>
          <p>
            Over time, it became clear that residents needed more than presence. They needed information. Data about their buildings, their neighborhoods, and their rights existed — but it was locked inside government databases, legal documents, and research reports that were never built for the people most affected.
          </p>
          <p>
            Wake Up was built to change that. Developed through a partnership between the NAACP Greater Hartford Branch and Farnam Associates, and powered by data from the CT Data Collaborative, this platform puts that information directly in residents' hands — alongside the tools to act on it.
          </p>
        </CollapsibleSection>

        <CollapsibleSection id="who" title="Who is it for?" open={!!openSections["who"]} onOpenChange={(open) => handleOpenChange("who", open)}>
          <p>
            Residents of Hartford's highest-poverty neighborhoods, and the advocates, legal aid lawyers, tenant organizers and community partners who work with them. It isn't a government tool or a research tool. It belongs to the community.
          </p>
        </CollapsibleSection>

        <CollapsibleSection id="partners" title="Who are our partners?" open={!!openSections["partners"]} onOpenChange={(open) => handleOpenChange("partners", open)}>
          <ul className="list-disc space-y-2 pl-5">
            <li><strong>NAACP Greater Hartford Branch</strong> — Organizational lead and community anchor</li>
            <li><strong>CT Data Collaborative</strong> — Primary data infrastructure and technical partner</li>
            <li><strong>Farnam Associates, LLC</strong> — Platform design and development</li>
            <li><strong>Wake Up Wednesday Community Partners</strong> — Program referrals</li>
          </ul>
        </CollapsibleSection>

        <CollapsibleSection id="credits" title="Credits" open={!!openSections["credits"]} onOpenChange={(open) => handleOpenChange("credits", open)}>
          <p>Built for and with NAACP Greater Hartford Branch</p>
          <p>Designed and developed by Joanne Sciulli, Farnam Associates, LLC</p>
          <p className="mt-2 text-[13px] text-muted-foreground">
            Data sourced from:
          </p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-[13px] text-muted-foreground">
            <li>CT Data Collaborative</li>
            <li>U.S. Census / American Community Survey</li>
            <li>City of Hartford Open Data (code enforcement, 311 requests, property records)</li>
            <li>Hartford Navigator (resource listings)</li>
          </ul>
        </CollapsibleSection>

        <CollapsibleSection id="data" title="Data Sources & Methodology" open={!!openSections["data"]} onOpenChange={(open) => handleOpenChange("data", open)}>
          <p>
            Building data (code violations, 311 complaints and owners) comes from{" "}
            <a href="https://data.hartford.gov/" target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">
              City of Hartford Open Data <NewPageIcon />
            </a>{" "}
            and is refreshed every night. Neighborhood numbers come from the CT Data Collaborative, using the Census Bureau's 2024 American Community Survey 5-Year Estimates, which come out once a year. Resource listings come from{" "}
            <a href={NAVIGATOR_URL} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">
              Hartford Navigator <NewPageIcon />
            </a>{" "}
            and are refreshed every week. Public records have gaps and mistakes, and we say so where we know of them. If something looks wrong, tell us at a Wake Up Wednesday.
          </p>
          <p className="mt-2">
            For buildings owned by a company or organization, Your Home links to the{" "}
            <a href={OWNERSHIP_EXPLORER_URL} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">
              Neighborhood Property Ownership Explorer <NewPageIcon />
            </a>
            . You can also search it from Take Action for Your Home. The CT Data Collaborative runs that tool, not us. Its owners and its violation and complaint counts may not match ours.
          </p>
        </CollapsibleSection>

        <CollapsibleSection id="privacy" title="Privacy & Data Use" open={!!openSections["privacy"]} onOpenChange={(open) => handleOpenChange("privacy", open)}>
          <p>
            We don't sell your information, and you can use most of this site without an account. We save the addresses you look up, your plans and a summary of your survey answers. Google's Gemini AI uses your survey answers to write your plan. If you create an account, we save your email and any name, address or phone number you give us. We send NAACP updates only if you check the box.
          </p>
          <p>
            Our{" "}
            <Link to="/privacy" className="text-foreground underline">
              Privacy Policy
            </Link>{" "}
            explains what we save, who can see it, and how to have it deleted. Our{" "}
            <Link to="/terms" className="text-foreground underline">
              Terms of Use
            </Link>{" "}
            explain what this site can and can't do for you.
          </p>
        </CollapsibleSection>

        <CollapsibleSection id="replicability" title="A Note on Replicability" open={!!openSections["replicability"]} onOpenChange={(open) => handleOpenChange("replicability", open)}>
          <p>
            Concentrated poverty is not unique to Hartford. The conditions documented here — disinvestment, housing instability, fragmented systems, data locked away from the people it describes — exist in communities across the country.
          </p>
          <p>
            Wake Up was designed from the beginning to be replicable. The platform's architecture, data methodology, and community engagement model can be adapted for other cities and regions facing concentrated poverty.
          </p>
          <p>
            If you represent a community, organization, or funder interested in bringing this model to your city, talk with the NAACP Greater Hartford Branch. Replication takes partnership — this platform cannot simply be copied or deployed without the community infrastructure, data relationships, and local trust that make it work. Any replication must be done in collaboration with NAACP Greater Hartford Branch.
          </p>
          {/* Hidden until there's a contact email:
          <p className="text-[13px] text-muted-foreground italic">
            To start a conversation: [contact email]
          </p>
          */}
        </CollapsibleSection>

        <CollapsibleSection id="funding" title="Federal Funding Disclosure" open={!!openSections["funding"]} onOpenChange={(open) => handleOpenChange("funding", open)}>
          <p>
            This project is supported, in whole or in part, by federal award number SLFRP0128 awarded to the State of Connecticut by the U.S. Department of the Treasury.
          </p>
        </CollapsibleSection>

        {/* Contact section hidden until its email, website and social links are filled in:
        <CollapsibleSection id="contact" title="Contact" open={!!openSections["contact"]} onOpenChange={(open) => handleOpenChange("contact", open)}>
          <p className="text-[13px] text-muted-foreground italic">[Organization contact email]</p>
          <p className="text-[13px] text-muted-foreground italic">[NAACP Greater Hartford Branch website or address]</p>
          <p className="text-[13px] text-muted-foreground italic">[Wake Up Wednesday social media links]</p>
        </CollapsibleSection>
        */}
      </div>
    </AppShell>
  );
}
