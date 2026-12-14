import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";

const CONTACT_EMAIL = "info@greaterhartfordnaacp.org";

export const Route = createFileRoute("/accessibility")({
  head: () => ({
    meta: [
      { title: "Accessibility — Wake Up Hartford" },
      {
        name: "description",
        content: "How Wake Up Hartford works to be usable by everyone, and how to get help if something doesn't work for you.",
      },
      { property: "og:title", content: "Accessibility — Wake Up Hartford" },
    ],
  }),
  component: AccessibilityPage,
});

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="font-display text-[20px] text-foreground">{title}</h2>
      <div className="mt-2 space-y-3 text-[15px] leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

function AccessibilityPage() {
  return (
    <AppShell>
      <Link to="/dashboard" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" /> Back
      </Link>
      <h1 className="font-display text-3xl text-foreground">Accessibility</h1>
      <p className="mt-3 text-[15px] text-muted-foreground">
        <strong className="font-semibold text-foreground">Everyone in Hartford should be able to use this tool.</strong> That includes
        people who use a screen reader, a keyboard instead of a mouse, larger text, or a phone with a small screen.
      </p>

      <Section title="What we do">
        <ul className="list-disc space-y-2 pl-5">
          <li>We write in plain language, with short sentences and everyday words.</li>
          <li>The site works on phones, tablets and computers.</li>
          <li>Images and buttons have text labels that screen readers can read.</li>
          <li>Pages follow your device's light or dark setting.</li>
          <li>If your device is set to reduce motion, we turn off moving effects.</li>
          <li>
            You can <strong className="font-semibold text-foreground">listen</strong> to the building and neighborhood stories, and
            read them in <strong className="font-semibold text-foreground">English or Spanish</strong>. Your plan can be made in
            Spanish too.
          </li>
          <li>You can print your reports, letters and plans, or zoom in with your browser.</li>
        </ul>
        <p>
          We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at Level AA, the common standard for websites.
        </p>
      </Section>

      <Section title="What may not work well yet">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="font-semibold text-foreground">Maps</strong> are hard to use with a keyboard or screen reader. You
            can always type your address in the address box instead.
          </li>
          <li>
            <strong className="font-semibold text-foreground">Links to other websites</strong>, like Hartford Navigator and 211,
            are run by other groups. We can't fix problems on their sites.
          </li>
        </ul>
        <p>We keep testing and fixing the site. If something gets in your way, please tell us.</p>
      </Section>

      <Section title="Tell us or get help">
        <p>
          If any part of this site doesn't work for you, or you need information in another way, contact the Greater Hartford
          Branch NAACP:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Email{" "}
            <a href={`mailto:${CONTACT_EMAIL}?subject=Wake%20Up%20Hartford%20accessibility`} className="text-foreground underline">
              {CONTACT_EMAIL}
            </a>
            . Tell us the page and what happened.
          </li>
          <li>
            Visit us in person at Wake Up Wednesday, our weekly tent at Unity Plaza on Barbour Street. We can help you use the tool.
          </li>
        </ul>
        <p>We will get back to you as soon as we can.</p>
      </Section>

      <p className="mt-10 text-[13px] text-muted-foreground">Last updated December 2026.</p>
    </AppShell>
  );
}
