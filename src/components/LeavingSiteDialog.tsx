import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const SEEN_KEY = "wuh-leaving-alert-seen";

// Backs up sessionStorage, which some private-browsing modes block.
let seen = false;

function alreadySeen(): boolean {
  if (seen) return true;
  try {
    return sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markSeen() {
  seen = true;
  try {
    sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    // Remembered in `seen` until the page reloads.
  }
}

// Before the first link to another site in a visit, tells people how to get
// back here. One listener covers every link that opens a new page; add
// data-skip-leaving-alert to a link that shouldn't be slowed down.
export function LeavingSiteDialog() {
  const [href, setHref] = useState("");
  const [open, setOpen] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      // Ctrl, Shift and similar clicks mean the person knows where they're going.
      if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const target = e.target instanceof Element ? e.target : null;
      const link = target?.closest<HTMLAnchorElement>('a[target="_blank"]');
      if (!link || link.hasAttribute("data-skip-leaving-alert")) return;
      if (!/^https?:$/.test(link.protocol) || link.origin === window.location.origin) return;
      if (alreadySeen()) return;

      e.preventDefault();
      markSeen();
      setHref(link.href);
      setInstalled(window.matchMedia("(display-mode: standalone)").matches);
      setOpen(true);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl bg-card text-card-foreground sm:rounded-2xl">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle className="font-display text-xl leading-tight">You&apos;re leaving Wake Up Hartford</DialogTitle>
          <DialogDescription className="pt-1 text-[15px] leading-relaxed text-card-foreground/80">
            This link opens a new page. To come back, close that page or switch back to the Wake Up Hartford{" "}
            {installed ? "app" : "tab"}.
          </DialogDescription>
        </DialogHeader>
        <div className="mt-1 flex flex-col gap-3 sm:flex-row">
          {/* A real link, so browsers don't block it as a pop-up. */}
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            data-skip-leaving-alert
            onClick={() => setOpen(false)}
            className="pop-btn inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-pink px-5 py-2.5 text-[15px] font-bold text-primary-foreground"
          >
            Continue <ExternalLink className="h-4 w-4" aria-hidden />
          </a>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="pop-btn inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-card px-5 py-2.5 text-[15px] font-semibold text-card-foreground"
          >
            Stay here
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
