// The three kinds of buttons and links, each with its own look, so people can
// tell what will happen before they tap:
//   - DoItButton: something you do here, in the app. Solid orange, arrow.
//   - CallButton: calls a phone number. Pink outline, phone icon, says "Call".
//   - SiteLink: opens another website in a new page. Purple underlined link.
// Use them on light cards (bg-card), which stay light in dark mode too.
import type { ReactNode } from "react";
import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowRight, Phone } from "lucide-react";
import { NewPageIcon } from "@/components/NewPageIcon";

export function DoItButton({ children, ...link }: LinkProps & { children: ReactNode }) {
  return (
    <Link
      {...link}
      className="pop-btn inline-flex min-h-10 items-center gap-1.5 rounded-full bg-pink px-4 py-2 text-sm font-bold text-primary-foreground"
    >
      {children}
      <ArrowRight className="h-4 w-4" aria-hidden />
    </Link>
  );
}

/** A tel: link. `number` may be formatted any way; only its digits are dialed. */
export function CallButton({ number, children }: { number: string; children?: ReactNode }) {
  return (
    <a
      href={`tel:${number.replace(/\D/g, "")}`}
      className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border-2 border-pink-deep bg-card px-4 py-1.5 text-sm font-bold text-pink-deep hover:bg-pink/10"
    >
      <Phone className="h-4 w-4" aria-hidden />
      {children ?? `Call ${number}`}
    </a>
  );
}

export function SiteLink({ href, children, className = "" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1 font-semibold text-primary-deep underline underline-offset-2 hover:no-underline ${className}`}
    >
      {children}
      <NewPageIcon />
    </a>
  );
}
