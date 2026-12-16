import { Link } from "@tanstack/react-router";
import wakeUpLogo from "@/assets/wake-up-hartford.png";

// Site footer: logo, credits and links, ending in the four-color stripe. Colors are fixed so it looks the same in light and dark mode.
const COLORS = {
  background: "#16101F",
  orange: "#EB7530",
  pink: "#EC4899",
  cyan: "#33B4F3",
  purple: "#9B4DCA",
};

const EXPLORE = [
  { to: "/life", label: "Your life" },
  { to: "/home", label: "Your home" },
  { to: "/neighborhood", label: "Your block" },
  { to: "/profile", label: "Your profile" },
] as const;

const linkClass =
  "text-[14px] text-white/75 underline-offset-4 transition-colors hover:text-white hover:underline";

export function SiteFooter() {
  return (
    <footer className="text-white print:hidden" style={{ backgroundColor: COLORS.background }}>
      {/* Logo, credits and links */}
      <div className="mx-auto grid max-w-5xl gap-10 px-6 pb-10 pt-12 sm:px-10 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <img src={wakeUpLogo} alt="Wake Up Hartford" className="h-auto w-48" />
          <p className="mt-4 text-[14px] text-white/80">
            Developed by{" "}
            <span className="font-semibold text-white">Greater Hartford Branch NAACP</span>
          </p>
          <p className="mt-1 text-[13px] text-white/60">
            in collaboration with Farnam Associates, LLC.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-8 md:col-span-2">
          <nav aria-label="Explore">
            <h3 className="text-[14px] font-semibold text-white">Explore</h3>
            <ul className="mt-3 space-y-2.5">
              {EXPLORE.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className={linkClass}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Resources">
            <h3 className="text-[14px] font-semibold text-white">Resources</h3>
            <ul className="mt-3 space-y-2.5">
              <li>
                <Link to="/find-help" className={linkClass}>
                  Get help
                </Link>
              </li>
              <li>
                <Link to="/about" className={linkClass}>
                  About us
                </Link>
              </li>
              <li>
                <Link to="/about" hash="data" className={linkClass}>
                  Data &amp; methodology
                </Link>
              </li>
              <li>
                <a href="mailto:info@greaterhartfordnaacp.org" className={linkClass}>
                  Contact
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-6 sm:px-10">
        <div className="flex flex-col gap-3 border-t border-white/10 py-6 text-[13px] text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Greater Hartford Branch NAACP</p>
          <div className="flex gap-5">
            <Link to="/privacy" className={linkClass + " !text-[13px]"}>
              Privacy
            </Link>
            <Link to="/terms" className={linkClass + " !text-[13px]"}>
              Terms
            </Link>
            <Link to="/accessibility" className={linkClass + " !text-[13px]"}>
              Accessibility
            </Link>
          </div>
        </div>
      </div>

      {/* Four-color stripe */}
      <div className="flex h-1.5" aria-hidden>
        <div className="flex-1" style={{ backgroundColor: COLORS.cyan }} />
        <div className="flex-1" style={{ backgroundColor: COLORS.purple }} />
        <div className="flex-1" style={{ backgroundColor: COLORS.pink }} />
        <div className="flex-1" style={{ backgroundColor: COLORS.orange }} />
      </div>
    </footer>
  );
}
