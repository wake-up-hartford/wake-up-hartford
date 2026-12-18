import { NewPageIcon } from "@/components/NewPageIcon";
import headerPhoto from "@/assets/photos/header-landing.webp";
import { AppShell } from "@/components/AppShell";
import { StartChoices, useFirstName } from "@/components/start/StartChoices";
import { createFileRoute, Link } from "@tanstack/react-router";
import { siteUrl } from "@/lib/site";
import { Calendar } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import wakeUpLogo from "@/assets/wake-up-hartford.png";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Wake Up Hartford — Know Your Home. Know Your Block." },
      {
        name: "description",
        content:
          "A community guide from the Greater Hartford Branch NAACP. Plain-language data about your home, your neighborhood, and your life.",
      },
      { property: "og:title", content: "Wake Up Hartford — Know Your Home. Know Your Block." },
      {
        property: "og:description",
        content: "See the facts. Find the resources. Build the plan.",
      },
      { property: "og:url", content: siteUrl("/") },
      { property: "og:image", content: siteUrl("/og-image.jpg") },
    ],
    links: [
      { rel: "canonical", href: siteUrl("/") },
    ],
  }),
  component: StartPage,
});

// One start page: the brand header, then the three choices, the profile or
// register button, Quick Tools and the Wednesday gathering. It replaces the
// separate landing page and dashboard.
function StartPage() {
  const { user } = useAuth();
  const firstName = useFirstName();

  return (
    <AppShell>
      {/* Dark header with a dimmed black-and-white photo, like the Wake Up Wednesday site */}
      <section className="relative isolate left-1/2 -mt-6 w-screen -translate-x-1/2 overflow-hidden bg-[#101010] pb-7 text-white">
        <img src={headerPhoto} alt="" aria-hidden className="absolute inset-0 -z-10 h-full w-full object-cover opacity-30 grayscale" />
        <div className="w-full px-4 pt-5 text-center">
          <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#FFBD2E]">
            {user ? `Welcome back, ${firstName ?? "neighbor"}` : "Welcome, neighbor"}
          </span>
        </div>
        <img
          src={wakeUpLogo}
          alt="Wake Up Hartford"
          className="mx-auto block h-auto w-full max-w-sm sm:max-w-md"
        />
        <p className="mx-auto max-w-md px-6 text-center text-sm font-medium text-white/85 sm:max-w-lg sm:text-base">
          Learn facts about your neighborhood and your home and&nbsp;get the tools to stabilize your life.
        </p>
        <h2 className="mx-auto mt-4 max-w-lg px-6 text-center font-display text-2xl font-extrabold uppercase leading-tight sm:text-3xl">
          <span className="text-accent">See it.</span>{" "}
          <span className="text-pink">Name it.</span>{" "}
          <span className="text-[#FFBD2E]">Fix it.</span>
        </h2>
      </section>

      <StartChoices />

      {/* Event strip */}
      <section className="pop-card pop-pink mt-10 bg-plum text-plum-foreground">
        <div className="flex items-start gap-3 px-5 py-5">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gold text-plum">
            <Calendar className="h-5 w-5" />
          </div>
          <div>
            <p className="w-fit rounded-full bg-pink px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-plum-foreground">
              JOIN US
            </p>
            <h3 className="mt-1 font-display text-xl leading-tight">Every <span className="font-script font-normal text-gold">Wednesday</span></h3>
            <p className="text-sm font-bold text-plum-foreground">10 AM to 4 PM</p>
            <p className="text-sm text-plum-foreground/85">
              <a
                href="https://www.google.com/maps/place/Unity+Plaza/data=!4m2!3m1!1s0x0:0xcee017a08e0cd643?sa=X&ved=1t:2428&ictx=111"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-gold"
              >
                Unity Plaza · Barbour Street · Hartford <NewPageIcon className="h-3 w-3" />
              </a>
              . Coffee, conversation, and your neighbors.
            </p>
          </div>
        </div>
      </section>
    </AppShell>
  );
}
