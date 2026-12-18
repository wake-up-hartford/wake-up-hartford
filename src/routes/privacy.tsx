import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { BackLink } from "@/components/BackLink";
import { AppShell } from "@/components/AppShell";
import { siteUrl } from "@/lib/site";

// Keep this page true to the code. If a change saves something new, keeps it
// longer, or sends it to another service, update this page in the same change.

const CONTACT_EMAIL = "info@greaterhartfordnaacp.org";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — Wake Up Hartford" },
      {
        name: "description",
        content: "What Wake Up Hartford saves about you, who can see it, which services we use, and how to have it deleted.",
      },
      { property: "og:title", content: "Privacy Policy — Wake Up Hartford" },
      { property: "og:url", content: siteUrl("/privacy") },
    ],
    links: [{ rel: "canonical", href: siteUrl("/privacy") }],
  }),
  component: PrivacyPage,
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

function EmailLink() {
  return (
    <a href={`mailto:${CONTACT_EMAIL}?subject=Wake%20Up%20Hartford%20privacy`} className="text-foreground underline">
      {CONTACT_EMAIL}
    </a>
  );
}

function PrivacyPage() {
  return (
    <AppShell>
      <BackLink />
      <h1 className="font-display text-3xl text-foreground">Privacy Policy</h1>
      <p className="mt-3 text-[15px] text-muted-foreground">
        <Term>You should know what happens to your information before you share it.</Term> Wake Up Hartford is run by the Greater
        Hartford Branch NAACP. This page says what we save, who can see it, and how to have it deleted.
      </p>

      <Section title="The short version">
        <ul className="list-disc space-y-2 pl-5">
          <li>We don't sell your information, and we don't show ads.</li>
          <li>You can use most of this site without giving your name or making an account.</li>
          <li>We save the addresses you look up, your plans, and a summary of your survey answers.</li>
          <li>Google's AI uses your survey answers to write your plan. We don't send it your name or email.</li>
          <li>You can ask us to delete your information at any time.</li>
        </ul>
      </Section>

      <Section title="What we save">
        <ul className="list-disc space-y-3 pl-5">
          <li>
            <Term>If you don't have an account.</Term> We give your visit a random ID, so your plan stays yours and we can count
            visitors. The ID isn't linked to your name or email.
          </li>
          <li>
            <Term>What you look up.</Term> In Your Home, we save the address you look up. In Your Block, we save the neighborhood,
            not the address. We also count when people start the survey or use the stories and audio. If you're signed in, these are
            linked to your account.
          </li>
          <li>
            <Term>Your Life.</Term> When you make a plan, we save:
            <ul className="mt-2 list-[circle] space-y-1 pl-5">
              <li>the plan, and which steps you check off</li>
              <li>how each area of your life scored, such as housing or health, and what matters most to you</li>
              <li>
                the details you add: how many adults and children are in your home, your county, the time and ride you have, your
                language, the benefits you get, and anything you type about what worries you
              </li>
            </ul>
            <span className="mt-2 block">We don't save your answer to each survey question in our database.</span>
          </li>
          <li>
            <Term>If you make an account.</Term> We save your email. We also save your name, phone number, home address and ZIP code
            if you give them to us. If you sign in with Google, Google shares your name, email and profile picture link.
          </li>
          <li>
            <Term>App feedback.</Term> If you fill out the quick survey about this site, we save your answers and comments with your
            visit ID or account.
          </li>
        </ul>
        <p>
          The letters you write to a landlord are made in your browser. We don't save what you type in them.
        </p>
      </Section>

      <Section title="What stays on your device">
        <p>
          Your browser keeps some things so you don't lose your place: your sign-in, the last address you looked up, your survey
          answers, and the dates you set for your plan.
        </p>
        <p>
          <Term>Using a shared phone or computer?</Term> Open the menu and choose <Term>Start over</Term>. It signs you out and
          clears these from the browser. It can't clear the browser's own history.
        </p>
      </Section>

      <Section title="How we use it">
        <ul className="list-disc space-y-2 pl-5">
          <li>To write your plan and let you come back to it.</li>
          <li>To see how the site is used and make it better.</li>
          <li>To keep the site working and stop misuse.</li>
          <li>To sign you in and send emails about your account, such as a password reset.</li>
          <li>To send you NAACP updates by email, only if you check the box saying we can.</li>
        </ul>
      </Section>

      <Section title="Who can see it">
        <p>
          Your plan and survey answers aren't public. Other visitors can't see them.
        </p>
        <p>
          A small number of people who run this site for the NAACP can see the names and emails of people with accounts, the feedback
          people send, and totals, such as how many plans were made. The people who look after the database can reach everything
          saved in it. They look only when they need to fix a problem, keep the site safe, or answer a request from you.
        </p>
        <p>
          We don't sell or rent your information. We would share it outside this list only if the law requires it, or if you ask us
          to.
        </p>
      </Section>

      <Section title="Services that help run this site">
        <p>These companies and agencies handle some information for us. Each has its own privacy policy.</p>
        <ul className="list-disc space-y-3 pl-5">
          <li>
            <Term>Google.</Term> Gemini, Google's AI, gets your survey answers and the details you add, so it can write your plan. It
            also writes the building and neighborhood stories from public records, which can include the owner's name. Street View
            gets the location of the address you look up. Google also provides Google sign-in, the site's fonts, and the email account
            we send from.
          </li>
          <li>
            <Term>ElevenLabs</Term> turns stories into audio. It gets the words of the story, not who is listening.
          </li>
          <li>
            <Term>OpenStreetMap</Term> provides our maps. It gets the address you look up in Your Home, or the spot you tap on that
            map, to find the place.
          </li>
          <li>
            <Term>The U.S. Census Bureau</Term> gets the address you type in Your Block, to find your neighborhood.
          </li>
          <li>
            <Term>CT Data Collaborative</Term> gets the street name when you look up a building owned by a company or organization, so
            we can link to that building in its ownership tool. We don't send it anything about you. If you tap the link, its website
            gets the building's address.
          </li>
          <li>
            <Term>Supabase</Term> stores our database and sign-ins. <Term>Netlify</Term> runs the website.
          </li>
        </ul>
        <p>
          Like every website you visit, these services can see basic technical details, such as your internet (IP) address. Links to
          other sites, such as 211 or Hartford Navigator, follow those sites' own rules.
        </p>
        <p>
          <Term>A tip:</Term> when you tell us what worries you most, leave out names, phone numbers and other private details. Your
          plan will work without them.
        </p>
      </Section>

      <Section title="How long we keep it">
        <p>
          We keep your information until you delete it or ask us to. We don't delete it on a set schedule yet.
        </p>
      </Section>

      <Section title="Your choices">
        <ul className="list-disc space-y-3 pl-5">
          <li>
            <Term>Delete a plan.</Term> Go to{" "}
            <Link to="/plans" className="text-foreground underline">
              Your Plans
            </Link>{" "}
            and choose the trash can. This deletes the plan and its steps. To delete the survey summary behind it too, email us.
          </li>
          <li>
            <Term>Change your details.</Term> Update your name, phone number, and whether we can send you NAACP emails in{" "}
            <Link to="/profile" className="text-foreground underline">
              Your Profile
            </Link>
            . To change your home address, email us.
          </li>
          <li>
            <Term>See or delete everything.</Term> Email <EmailLink /> from the address on your account. Ask for a copy of what we
            have, or ask us to delete your account and everything linked to it.
          </li>
          <li>
            <Term>No account?</Term> We may not be able to tell which information is yours, because we don't have your name. Delete
            your plan before you choose Start over or clear your browser.
          </li>
        </ul>
      </Section>

      <Section title="Public records about buildings">
        <p>
          The building details we show come from public City of Hartford records, not from people who use this site. You can look up
          any Hartford address. We show code violations, 311 complaints, and the owner's name and mailing address.
        </p>
        <p>
          When the city's records suggest that someone lives in a single-family home they own, we leave out their mailing address.
          We still show their name.
        </p>
        <p>
          Is a record about you wrong, or do you have a safety concern? Email <EmailLink />. We copy these records from the city, so
          the city may need to correct its own copy too.
        </p>
      </Section>

      <Section title="Children">
        <p>
          This site is made for adults. You must be 18 or older to make an account or a plan. We don't check anyone's age. If you
          think someone under 18 has made one, tell us and we'll delete it.
        </p>
      </Section>

      <Section title="Keeping it safe">
        <p>
          We send information over a secure connection, and each person's plans are locked to their own account or visit. No website
          can promise perfect safety. If we learn that someone got into your information who shouldn't have, we'll tell you as the
          law requires.
        </p>
      </Section>

      <Section title="Changes and questions">
        <p>
          Our{" "}
          <Link to="/terms" className="text-foreground underline">
            Terms of Use
          </Link>{" "}
          explain what this site can and can't do for you.
        </p>
        <p>If we change how we handle your information, we'll update this page and the date below.</p>
        <p>
          Questions? Email <EmailLink />, or visit us at Wake Up Wednesday, our weekly tent at Unity Plaza on Barbour Street.
        </p>
      </Section>

      <p className="mt-10 text-[13px] text-muted-foreground">Last updated December 16, 2026.</p>
    </AppShell>
  );
}
