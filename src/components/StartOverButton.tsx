import { useState } from "react";
import { RotateCcw } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";
import { startOverOnThisDevice } from "@/lib/clear-device";

// A menu item for shared computers and tablets (libraries, events): clears
// this device for the next person, after asking first.
export function StartOverButton({ onOpen }: { onOpen?: () => void }) {
  const { user, isAnonymous } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const signedIn = !!user && !isAnonymous;

  const confirm = async () => {
    setBusy(true);
    await startOverOnThisDevice();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          onOpen?.();
          setOpen(true);
        }}
        className="flex w-full items-start gap-3 rounded-2xl px-4 py-3 text-left transition-colors hover:bg-muted/60"
      >
        <RotateCcw className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
        <span>
          <span className="block text-[15px] font-semibold">Start over</span>
          <span className="block text-[12px] leading-snug text-card-foreground/70">
            Using a shared device? Clear it for the next person.
          </span>
        </span>
      </button>

      <Dialog open={open} onOpenChange={(o) => !busy && setOpen(o)}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl bg-card text-card-foreground sm:rounded-2xl">
          <DialogHeader className="pr-6 text-left">
            <DialogTitle className="font-display text-xl leading-tight">Start over on this device?</DialogTitle>
            <DialogDescription className="pt-1 text-[15px] leading-relaxed text-card-foreground/80">
              {signedIn
                ? "This signs you out and clears the addresses and answers saved on this device. Your saved plans stay in your account."
                : "This clears your answers, your plan and the addresses you looked up from this device, so the next person can't see them. To keep your plan, save it with your email first."}
            </DialogDescription>
          </DialogHeader>
          <div className="mt-1 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={confirm}
              disabled={busy}
              className="pop-btn inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-pink px-5 py-2.5 text-[15px] font-bold text-primary-foreground disabled:opacity-60"
            >
              {busy ? "Clearing…" : "Yes, start over"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              disabled={busy}
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-card-foreground/20 px-5 py-2.5 text-[15px] font-semibold"
            >
              Cancel
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
