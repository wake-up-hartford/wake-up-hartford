import { ExternalLink } from "lucide-react";

// Marks a link that opens a new page.
export function NewPageIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <>
      <ExternalLink className={`inline shrink-0 print:hidden ${className}`} aria-hidden />
      <span className="sr-only"> (opens a new page)</span>
    </>
  );
}
