import { NewPageIcon } from "@/components/NewPageIcon";
import { createFileRoute, Link } from "@tanstack/react-router";
import { siteUrl } from "@/lib/site";
import { ArrowRight, Calendar } from "lucide-react";
import { useEffect, useState } from "react";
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
  component: Landing,
});

// A tap on a phone also fires mouse-style events; only a real mouse or pen
// should count as hovering.
const isMousePointer = (e: { pointerType: string }) =>
  e.pointerType === "mouse" || e.pointerType === "pen";

// Desktops and laptops with a mouse can hover; phones and tablets cannot.
function useCanHover() {
  const [canHover, setCanHover] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setCanHover(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return canHover;
}

function Landing() {
  const { user } = useAuth();
  const [activeCircle, setActiveCircle] = useState<string | null>(null);
  const canHover = useCanHover();

  const toggle = (id: string) =>
    setActiveCircle((cur) => (cur === id ? null : id));

  const activate = (id: string) => setActiveCircle(id);
  const deactivate = (id: string) =>
    setActiveCircle((cur) => (cur === id ? null : cur));

  return (
    <main className="min-h-dvh bg-background text-foreground">
      <div className="w-full px-4 pt-4 text-center">
        <span className="inline-block rounded-full border-[1.5px] border-plum bg-card px-4 py-1 text-xs font-semibold uppercase tracking-wider text-plum">
          Greater Hartford NAACP presents
        </span>
      </div>
      <img
        src={wakeUpLogo}
        alt="Wake Up Hartford"
        className="block w-full h-auto sm:max-w-md sm:mx-auto md:max-w-lg lg:max-w-xl"
      />
      <p className="mx-auto max-w-md px-6 pb-0 text-center text-sm font-medium text-foreground/80 sm:max-w-lg whitespace-pre-line sm:text-base">
        Learn facts about your neighborhood and your home and&nbsp;get the tools to stabilize your life.
      </p>
      <h2 className="mx-auto my-4 max-w-lg px-6 text-center font-display text-2xl font-extrabold uppercase leading-tight sm:text-3xl">
        <span className="text-accent">See it.</span>{" "}
        <span className="text-pink">Name it.</span>{" "}
        <span className="font-script normal-case text-gold">Fix</span>{" "}
        <span className="text-primary">it.</span>
      </h2>
      <p className="mx-auto max-w-md px-6 text-center text-sm font-medium text-foreground/80 sm:max-w-lg sm:text-base">
        <em>This site will guide you through ACTIONS to improve...</em>
      </p>


      {/* Triangle of pillar circles */}
      <section className="mx-auto flex max-w-md flex-col items-center px-6 pt-4 pb-8 sm:pt-6 sm:pb-12">
        <Circle
          id="life"
          label="Your Life"
          popup="Tell us what you're facing. Get a plan that's built for you."
          className="pop-card pop-pink bg-accent text-accent-foreground"
          popupClassName="bg-accent-popup text-accent-foreground"
          delay={300}
          active={activeCircle === "life"}
          onToggle={toggle}
          onActivate={() => activate("life")}
          onDeactivate={() => deactivate("life")}
          canHover={canHover}
          stackClass="z-10"
        />
        <div className="flex items-center justify-center gap-1 -mt-3 sm:-mt-4">
          <Circle
            id="home"
            label="Your Home"
            popup="Look up your address; Learn your rights."
            className="pop-card pop-orange bg-primary text-primary-foreground"
            popupClassName="bg-primary-popup text-primary-foreground"
            delay={1100}
            active={activeCircle === "home"}
            onToggle={toggle}
            onActivate={() => activate("home")}
            onDeactivate={() => deactivate("home")}
            canHover={canHover}
            stackClass="z-10"
          />
          <Circle
            id="neighborhood"
            label="Your Block"
            popup="Your block has a story. See the data behind it."
            className="pop-card pop-cyan bg-pink text-primary-foreground"
            popupClassName="bg-pink text-primary-foreground"
            delay={1900}
            active={activeCircle === "neighborhood"}
            onToggle={toggle}
            onActivate={() => activate("neighborhood")}
            onDeactivate={() => deactivate("neighborhood")}
            canHover={canHover}
            stackClass="z-10"
          />
        </div>
        <Link
          to="/dashboard"
          className="pop-btn mt-8 inline-flex items-center gap-2 rounded-full bg-pink px-6 py-3 text-sm font-bold uppercase tracking-wide text-plum-foreground"
        >
          Click to get started →
        </Link>
      </section>

      {/* Event strip */}
      <section className="mx-4 mb-8 rounded-3xl bg-plum text-plum-foreground sm:mx-auto sm:max-w-3xl pop-card pop-pink">
        <div className="mx-auto flex max-w-5xl flex-col gap-4 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gold text-plum">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <p className="w-fit rounded-full bg-pink px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-plum-foreground">
                JOIN US
              </p>
              <h3 className="mt-1 font-display text-xl leading-tight">Every <span className="font-script font-normal text-gold">Wednesday</span></h3>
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
        </div>
      </section>


      <footer className="border-t border-border/60 px-6 py-8 text-center text-[13px] text-foreground/70">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Developed by</p>
        <p className="mt-1 font-semibold text-foreground">
          Greater Hartford Branch NAACP
        </p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          in collaboration with Farnam Associates, LLC. and CT Data Collaborative 
        </p>
        <Link
          to="/about"
          className="mt-4 inline-block text-[13px] text-muted-foreground underline hover:text-foreground"
        >
          About This Tool
        </Link>
      </footer>
    </main>
  );
}


function Circle({
  id,
  label,
  popup,
  className,
  popupClassName,
  delay,
  active,
  onToggle,
  onActivate,
  onDeactivate,
  canHover,
  stackClass = "",
}: {
  id: string;
  label: string;
  popup: string;
  className: string;
  popupClassName: string;
  delay: number;
  active: boolean;
  onToggle: (id: string) => void;
  onActivate: () => void;
  onDeactivate: () => void;
  canHover: boolean;
  stackClass?: string;
}) {
  // On a phone there is no hover, so the popup opens on tap and closes
  // itself after a few seconds. On a desktop, hovering controls it directly.
  useEffect(() => {
    if (canHover || !active) return;
    const t = setTimeout(() => onToggle(id), 6000);
    return () => clearTimeout(t);
  }, [active, canHover, id, onToggle]);

  return (
    <div className={`relative ${stackClass} ${active ? "z-20" : ""}`}>
      <button
        type="button"
        onClick={canHover ? onActivate : () => onToggle(id)}
        onPointerEnter={
          canHover
            ? (e) => {
                if (isMousePointer(e)) onActivate();
              }
            : undefined
        }
        onPointerLeave={
          canHover
            ? (e) => {
                if (isMousePointer(e)) onDeactivate();
              }
            : undefined
        }
        onFocus={canHover ? onActivate : undefined}
        onBlur={canHover ? onDeactivate : undefined}
        aria-expanded={active}
        className={`circle-fly-in flex h-32 w-32 sm:h-40 sm:w-40 shrink-0 items-center justify-center rounded-full transition-transform duration-300 ease-out hover:scale-105 ${className}`}
        style={{ animationDelay: `${delay}ms` }}
      >
        <span className="font-display text-[17px] sm:text-[21px] font-extrabold leading-[1.1] text-center px-1 text-primary-foreground">
          <span className="block">{label.split(" ")[0]}</span>
          <span className="block text-[26px] sm:text-[32px]">{label.split(" ").slice(1).join(" ")}</span>
        </span>
      </button>
      {active && (
        <div
          role="dialog"
          className={`${canHover ? "popup-in" : "popup-cover"} pointer-events-none absolute inset-0 z-30 flex items-center justify-center rounded-full px-5 text-center text-sm sm:text-base font-medium leading-snug shadow-soft ${popupClassName} !text-primary-foreground`}
        >
          {popup}
        </div>
      )}
    </div>
  );
}
