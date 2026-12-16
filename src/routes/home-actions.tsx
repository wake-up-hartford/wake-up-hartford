import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, FileText, Phone, Scale, ShieldCheck, ClipboardList, Landmark, DollarSign, Search } from "lucide-react";
import { BackLink } from "@/components/BackLink";
import { AppShell } from "@/components/AppShell";
import { NewPageIcon } from "@/components/NewPageIcon";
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

/**
 * A link inside an action card. Provide either `to` (internal route) or
 * `href` (external URL / tel: / mailto:). The first link in `links` is
 * rendered as the primary CTA, the rest as muted secondary buttons.
 */
type ActionLink = {
  label: string;
  to?: string;
  href?: string;
};

type Action = {
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  links?: ActionLink[];
  /** When true, render a disabled "Coming soon" pill instead of links. */
  comingSoon?: boolean;
};

const ACTIONS: Action[] = [
  {
    title: "Write a complaint letter to your landlord",
    desc: "Fill in your information and get a formal letter based on Connecticut tenant law. Print, mail, or email it.",
    icon: FileText,
    links: [{ label: "Start letter", to: "/landlord-letter" }],
  },
  {
    title: "Report a code violation",
    desc: "Call Hartford 311 or file online to request a housing inspection for unsafe conditions.",
    icon: ClipboardList,
    links: [
      { label: "Call 311", href: "tel:311" },
      { label: "Website", href: "https://www.hartfordct.gov/Government/Departments/Hartford-311" },
      {
        label: "Download: What to Report and When",
        href: "https://www.hartfordct.gov/files/assets/public/v/1/hartford-311/hartford-311-documents/housing-enforcement-flyer.pdf",
      },
    ],
  },
  {
    title: "Find out who owns a building",
    desc: "Search an address, person or company to see who may be behind a building and what else they may own. Some matches are best guesses, so check before you act on them.",
    icon: Search,
    links: [{ label: "Search CTData's tool", href: OWNERSHIP_EXPLORER_URL }],
  },
  {
    title: "Get free legal help",
    desc: "Greater Hartford Legal Aid and CT Fair Housing Center help tenants with evictions, repairs, and discrimination — free.",
    icon: Scale,
    links: [
      { label: "Call legal aid", href: "tel:18604110050" },
      { label: "Website", href: "https://www.ghla.org/" },
    ],
  },
  {
    title: "Recover your security deposit",
    desc: "Your landlord must return your deposit — with interest — within 21 days of your written request. We'll generate the letter.",
    icon: DollarSign,
    links: [{ label: "Start letter", to: "/security-deposit-letter" }],
  },
  {
    title: "Call 211 for housing help",
    desc: "Rental assistance, shelter, eviction prevention, utility help — any time, day or night.",
    icon: Phone,
    links: [
      { label: "Dial 211", href: "tel:211" },
      { label: "Website", href: "https://www.211ct.org/" },
    ],
  },
  {
    title: "Know your rights as a tenant",
    desc: "Plain-language guide to repairs, deposits, eviction rules, and your right to complain without retaliation.",
    icon: ShieldCheck,
    links: [{ label: "Learn your rights", href: "https://ctlawhelp.org/en/housing/landlord-tenant/renters-rights" }],
  },
  {
    title: "Contact the City Council",
    desc: "Hartford's council members are elected citywide, so every one of them represents you. Tell them what's happening in your building.",
    icon: Landmark,
    links: [{ label: "See council members", href: "https://hartford.civicweb.net/portal/members.aspx?id=10" }],
  },
];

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

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {ACTIONS.map((a) => (
          <ActionCard key={a.title} action={a} />
        ))}
      </div>

      <p className="mt-8 text-center text-base text-muted-foreground">
        Have an action step to suggest? Tell the team and we'll add it.
      </p>
    </AppShell>
  );
}

const cardClass =
  "flex h-full flex-col pop-card pop-orange rounded-2xl bg-card p-5 text-left transition active:scale-[0.99]";

const primaryPillClass =
  "pop-btn inline-flex items-center gap-1 rounded-full bg-pink px-3 py-1.5 text-xs font-bold text-primary-foreground";

const secondaryPillClass =
  "inline-flex items-center gap-1 pop-btn rounded-full bg-card px-3 py-1.5 text-xs font-semibold text-card-foreground hover:bg-gold/30";

function ActionCard({ action }: { action: Action }) {
  const Icon = action.icon;
  const links = action.links ?? [];
  // When there's exactly one link and no "coming soon" badge, the whole card
  // becomes the link target — gives a bigger tap area on mobile.
  const wholeCardIsLink = !action.comingSoon && links.length === 1;
  const [primary, ...secondary] = links;

  const inner = (
    <>
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
          <Icon className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <h3 className="font-display text-lg leading-tight text-card-foreground">{action.title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-card-foreground/80">{action.desc}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 self-start">
        {action.comingSoon ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-muted/50 px-3 py-1.5 text-xs font-semibold text-muted-foreground/60">
            Coming soon
          </span>
        ) : (
          <>
            {primary && (
              wholeCardIsLink ? (
                // Outer <a>/<Link> wraps the card; render the primary CTA as a non-interactive pill.
                <span className={primaryPillClass.replace(" hover:bg-foreground/85", "")}>
                  {primary.label}
                  <LinkIcon link={primary} />
                </span>
              ) : (
                <PillLink link={primary} className={primaryPillClass} />
              )
            )}
            {secondary.map((link) => (
              <PillLink key={link.label} link={link} className={secondaryPillClass} external />
            ))}
          </>
        )}
      </div>
    </>
  );

  if (wholeCardIsLink && primary) {
    if (primary.to) {
      return <Link to={primary.to} className={cardClass}>{inner}</Link>;
    }
    return <a href={primary.href} className={cardClass} target="_blank" rel="noopener noreferrer">{inner}</a>;
  }
  return <div className={cardClass}>{inner}</div>;
}

function LinkIcon({ link }: { link: ActionLink }) {
  return link.href?.startsWith("http") ? <NewPageIcon /> : <ArrowRight className="h-3.5 w-3.5" />;
}

function PillLink({
  link,
  className,
  external = false,
}: {
  link: ActionLink;
  className: string;
  external?: boolean;
}) {
  const content = (
    <>
      {link.label}
      <LinkIcon link={link} />
    </>
  );
  if (link.to) {
    return (
      <Link to={link.to} className={className}>
        {content}
      </Link>
    );
  }
  return (
    <a
      href={link.href}
      className={className}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {content}
    </a>
  );
}
