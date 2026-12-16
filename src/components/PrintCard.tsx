import { Printer } from "lucide-react";

// Sits below a report card. The page builds the printout itself.
export function PrintCard({ body, onPrint, className = "" }: { body: string; onPrint: () => void; className?: string }) {
  return (
    <section className={`pop-card pop-cyan rounded-2xl bg-card p-5 text-card-foreground ${className}`}>
      <div className="flex items-start gap-3">
        <Printer className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="flex-1">
          <h2 className="font-display text-xl leading-tight">Print or save this report</h2>
          <p className="mt-1 text-sm text-card-foreground/80">{body}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onPrint}
        className="pop-btn mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-card px-5 py-3.5 font-display text-[15px] font-bold uppercase tracking-wide text-card-foreground transition-transform active:scale-[0.99]"
      >
        <Printer className="h-4 w-4" aria-hidden="true" /> Print this report
      </button>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        To save a copy, choose <strong>Save as PDF</strong> when the print window opens.
      </p>
    </section>
  );
}
