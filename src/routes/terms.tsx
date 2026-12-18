import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { BackLink } from "@/components/BackLink";
import { AppShell } from "@/components/AppShell";
import { siteUrl } from "@/lib/site";

const CONTACT_EMAIL = "info@greaterhartfordnaacp.org";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Use — Wake Up Hartford" },
      {
        name: "description",
        content: "What Wake Up Hartford can and can't do for you, where its information comes from, and the rules for using it.",
      },
      { property: "og:title", content: "Terms of Use — Wake Up Hartford" },
      { property: "og:url", content: siteUrl("/terms") },
    ],
    links: [{ rel: "canonical", href: siteUrl("/terms") }],
  }),
  component: TermsPage,
});

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="font-display text-[20px] text-foreground">{title}</h2>
      <div className="mt-2 space-y-3 text-[15px] leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

function Term({ children }: { children: ReactNode }) {
  return <strong className="font-semibold text-foreground">{children}</strong>;
}

function PhoneLink({ number }: { number: string }) {
  return (
    <a href={`tel:${number.replace(/-/g, "")}`} className="text-foreground underline">
      {number}
    </a>
  );
}

function TermsPage() {
  return (
    <AppShell>
      <BackLink />
      <h1 className="font-display text-3xl text-foreground">Terms of Use</h1>
      <p className="mt-3 text-[15px] text-muted-foreground">
        <Term>You should know what this site can and can't do for you.</Term> Wake Up Hartford is a free tool run by the Greater
        Hartford Branch NAACP. By using it, you agree to these terms.
      </p>

      <Section title="The short version">
        <ul className="list-disc space-y-2 pl-5">
          <li>This site gives you information, not legal advice.</li>
          <li>Public records and AI can both be wrong. Check anything important before you act on it.</li>
          <li>Don't use this site to threaten or harass anyone.</li>
          <li>You must be 18 or older to make an account or a plan.</li>
        </ul>
      </Section>

      <Section title="If you need help right now">
        <p>No one watches this site for emergencies. Call or text one of these instead:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <Term>Danger or a medical emergency:</Term> call <PhoneLink number="911" />.
          </li>
          <li>
            <Term>Thoughts of suicide or a mental health crisis:</Term> call or text <PhoneLink number="988" />.
          </li>
          <li>
            <Term>Abuse at home:</Term> call CT Safe Connect at <PhoneLink number="888-774-2900" />.
          </li>
          <li>
            <Term>Shelter, food or other urgent help:</Term> call <PhoneLink number="211" />.
          </li>
        </ul>
      </Section>

      <Section title="Information, not legal advice">
        <p>
          We explain tenants' rights in general, and our letters are templates. We aren't your lawyer, and using this site doesn't
          make us your lawyer. Read a letter carefully and make sure every fact is true before you send it.
        </p>
        <p>
          If you have an eviction notice, a court date or a deadline, talk to a lawyer or legal aid as soon as you can.{" "}
          <Link to="/find-help" className="text-foreground underline">
            Find Help
          </Link>{" "}
          lists places to call. This site doesn't give medical or financial advice either.
        </p>
      </Section>

      <Section title="Public records can be wrong">
        <ul className="list-disc space-y-3 pl-5">
          <li>
            Building records come from the City of Hartford. Neighborhood numbers come from the CT Data Collaborative and the U.S.
            Census Bureau. We don't create these records, and they can be late, missing or wrong.
          </li>
          <li>
            If nothing is on record for a building, that doesn't mean it's safe. People may not have reported a problem.
          </li>
          <li>A complaint is a report that someone made. It doesn't prove that an owner broke the law.</li>
          <li>For court or any other official use, get the records from the city.</li>
        </ul>
        <p>
          <Link to="/about" hash="data" className="text-foreground underline">
            See where our data comes from
          </Link>
          .
        </p>
      </Section>

      <Section title="AI can be wrong">
        <p>
          Google's Gemini AI writes your plan and the building and neighborhood stories. It can make mistakes, and it doesn't know
          your whole situation. Use your plan as a starting point. You decide which steps are right for you.
        </p>
        <p>A plan isn't an application, and it doesn't promise that you'll get housing, benefits or any other help.</p>
      </Section>

      <Section title="Other organizations">
        <p>
          Most of the help we list comes from Hartford Navigator. We don't run those programs. Their hours, rules and openings can
          change, so call before you go. Listing a program doesn't mean we recommend it or promise it can help you.
        </p>
        <p>When you follow a link to another website, its own rules apply.</p>
      </Section>

      <Section title="Rules for using this site">
        <ul className="list-disc space-y-2 pl-5">
          <li>Don't use names, addresses or records from this site to threaten, harass or discriminate against anyone.</li>
          <li>Don't use this site to decide whether to rent to someone, hire them or give them credit.</li>
          <li>Don't pretend to be someone else, or enter another person's private details without their OK.</li>
          <li>Don't try to break into the site, overload it, or copy its data with automated tools.</li>
          <li>Keep your password private.</li>
        </ul>
        <p>You can print and share reports, letters and plans. We may limit or close an account that breaks these rules.</p>
      </Section>

      <Section title="Your privacy">
        <p>
          Our{" "}
          <Link to="/privacy" className="text-foreground underline">
            Privacy Policy
          </Link>{" "}
          says what we save, who can see it, and how to have it deleted.
        </p>
      </Section>

      <Section title="What we can't promise">
        <p>
          We work to keep this site helpful and correct, but we offer it as it is. We can't promise that it will always be right or
          always be working. We may change it or stop running it.
        </p>
        <p>
          As far as the law allows, the Greater Hartford Branch NAACP and the partners who helped build this site aren't responsible
          for losses that come from using it or relying on it. These terms don't take away any rights that the law says you can't give
          up. Connecticut law applies to them.
        </p>
      </Section>

      <Section title="Changes and questions">
        <p>If we change these terms, we'll update this page and the date below.</p>
        <p>
          Questions, or see something wrong? Email{" "}
          <a href={`mailto:${CONTACT_EMAIL}?subject=Wake%20Up%20Hartford%20terms`} className="text-foreground underline">
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </Section>

      <p className="mt-10 text-[13px] text-muted-foreground">Last updated December 16, 2026.</p>
    </AppShell>
  );
}
