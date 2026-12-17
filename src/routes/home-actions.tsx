import { createFileRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { BackLink } from "@/components/BackLink";
import { AppShell } from "@/components/AppShell";
import { CallButton, DoItButton, SiteLink } from "@/components/LinkButtons";
import { OWNERSHIP_EXPLORER_URL } from "@/lib/ctdata-ownership";
import { ScriptWord } from "@/components/ScriptWord";

export const Route = createFileRoute("/home-actions")({
  head: () => ({
    meta: [
      { title: "Take Action on Your Home — Wake Up Hartford" },
      { name: "description", content: "Concrete steps you can take to improve your housing situation in Hartford." },
    ],
  }),
  component: HomeActionsPage,
});

// Grouped by what happens when you tap: do it here, call someone, or read
// more on another site. See src/components/LinkButtons.tsx for the styles.

function HomeActionsPage() {
  return (
    <AppShell>
      <BackLink to="/home" />

      <header className="mb-2">
        <h1 className="font-display text-[26px] font-extrabold uppercase leading-tight text-foreground">
          Take action for your <span className="font-script normal-case text-pink"><ScriptWord>Home</ScriptWord></span>
        </h1>
        <p className="mt-3 text-[15px] text-muted-foreground"><strong className="font-semibold text-foreground">Unsafe housing isn't your fault, and you don't have to accept it.</strong> Start with one step today. It's even stronger when neighbors in your building do it together.</p>
      </header>

      <Section title="Do it here">
        <Item
          title="Write a complaint letter to your landlord"
          desc="Fill in your information and get a formal letter based on Connecticut tenant law. Print, mail, or email it."
        >
          <DoItButton to="/landlord-letter">Start letter</DoItButton>
        </Item>
        <Item
          title="Get your security deposit back"
          desc="Your landlord must return your deposit, with interest, within 21 days of your written request. We'll write the letter with you."
        >
          <DoItButton to="/security-deposit-letter">Start letter</DoItButton>
        </Item>
      </Section>

      <Section title="Call for help">
        <Item
          title="Report a code violation"
          desc="Hartford 311 can send an inspector to check unsafe conditions."
          action={<CallButton number="311">Call 311</CallButton>}
        >
          <SiteLink href="https://www.hartfordct.gov/Government/Departments/Hartford-311">Visit 311's website</SiteLink>
          <SiteLink href="https://www.hartfordct.gov/files/assets/public/v/1/hartford-311/hartford-311-documents/housing-enforcement-flyer.pdf">
            What to report and when (PDF)
          </SiteLink>
        </Item>
        <Item
          title="Get free legal help"
          desc="Greater Hartford Legal Aid and the CT Fair Housing Center help tenants with evictions, repairs and discrimination, for free."
          action={<CallButton number="18604110050">Call legal aid</CallButton>}
        >
          <SiteLink href="https://www.ghla.org/">Visit their website</SiteLink>
        </Item>
        <Item
          title="Get housing help, any time"
          desc="2-1-1 helps with rent, shelter, eviction prevention and utilities, day or night."
          action={<CallButton number="211">Call 211</CallButton>}
        >
          <SiteLink href="https://www.211ct.org/">Visit 211's website</SiteLink>
        </Item>
      </Section>

      <Section title="Learn more on other sites">
        <Item
          title="Know your rights as a tenant"
          desc="A plain-language guide to repairs, deposits, eviction rules, and your right to complain without retaliation."
        >
          <SiteLink href="https://ctlawhelp.org/en/housing/landlord-tenant/renters-rights">Read the guide on CTLawHelp</SiteLink>
        </Item>
        <Item
          title="Find out who owns a building"
          desc="Search an address, person or company to see who may be behind a building and what else they may own. Some matches are best guesses, so check before you act on them."
        >
          <SiteLink href={OWNERSHIP_EXPLORER_URL}>Search CTData's tool</SiteLink>
        </Item>
        <Item
          title="Contact the City Council"
          desc="Hartford's council members are elected citywide, so every one of them represents you. Tell them what's happening in your building."
        >
          <SiteLink href="https://hartford.civicweb.net/portal/members.aspx?id=10">See council members</SiteLink>
        </Item>
      </Section>

      <p className="mt-8 text-center text-base text-muted-foreground">
        Have an action step to suggest? Tell the team and we'll add it.
      </p>
    </AppShell>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">{title}</h2>
      <div className="pop-card pop-orange divide-y divide-border rounded-2xl bg-card px-4 text-card-foreground">
        {children}
      </div>
    </section>
  );
}

/** One step. `action` sits beside the title on wider screens; `children` go below the description. */
function Item({ title, desc, action, children }: { title: string; desc: string; action?: ReactNode; children?: ReactNode }) {
  return (
    <div className="py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-56">
          <h3 className="font-display text-lg leading-tight">{title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-card-foreground/80">{desc}</p>
        </div>
        {action}
      </div>
      {children && <div className="mt-3 flex flex-col items-start gap-2 text-sm">{children}</div>}
    </div>
  );
}
