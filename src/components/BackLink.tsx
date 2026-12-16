import { Link, useMatch } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { cameFrom, useBackTrail, useOpenHomeReport, type TrailPage } from "@/lib/back-trail";

const NAMES: Record<string, string> = {
  "/": "Welcome page",
  "/dashboard": "Dashboard",
  "/life": "Your Life",
  "/home": "Your Home",
  "/neighborhood": "Your Block",
  "/profile": "Your Profile",
  "/plans": "Your Plans",
  "/home-actions": "Take Action",
  "/neighborhood-actions": "Take Action",
  "/find-help": "Find Help",
  "/landlord-letter": "your letter",
  "/security-deposit-letter": "your letter",
  "/about": "About This Tool",
  "/accessibility": "Accessibility",
  "/privacy": "Privacy Policy",
  "/terms": "Terms of Use",
  "/survey": "survey",
};

function nameOf(page: TrailPage, reportOpen: boolean): string {
  if (page.path === "/home" && reportOpen) return "your report";
  if (page.path === "/neighborhood" && page.search.neighborhood) return "your report";
  if (page.path.startsWith("/plan/")) return "your plan";
  if (page.path.startsWith("/admin")) return "Admin";
  return NAMES[page.path] ?? "last page";
}

type Props = {
  /** Always go here. Leave out to return to the page the person came from. */
  to?: string;
  search?: Record<string, unknown>;
  /** Pages that aren't a good place to return to from here. */
  skip?: (path: string) => boolean;
  className?: string;
};

/**
 * The "Back to…" link at the top of a page. It names the page it opens, and
 * goes to the Dashboard when someone came straight to this page.
 */
export function BackLink({ to, search = {}, skip, className = "mb-4" }: Props) {
  const here = useMatch({ strict: false, select: (m) => m.pathname });
  const trail = useBackTrail();
  const reportOpen = !!useOpenHomeReport();
  const page: TrailPage = to
    ? { path: to, search }
    : (cameFrom(trail, here, skip) ?? { path: "/dashboard", search: {} });

  return (
    <Link
      to={page.path as never}
      search={(page.path === "/home" ? {} : page.search) as never}
      state={page.path === "/home" && reportOpen ? { reopenReport: true } : {}}
      className={`${className} inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground print:hidden`}
    >
      <ChevronLeft className="h-4 w-4" /> Back to {nameOf(page, reportOpen)}
    </Link>
  );
}
