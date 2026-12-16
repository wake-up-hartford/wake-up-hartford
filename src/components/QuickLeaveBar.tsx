import { X } from "lucide-react";
import { leavePageFast } from "@/lib/clear-device";

/**
 * Stays at the top of the survey and plan pages, so someone can hide them fast
 * if another person walks in. It says nothing about why, since they may see it.
 */
export function QuickLeaveBar() {
  return (
    <>
      <div className="fixed inset-x-0 top-0 z-40 border-b-[1.5px] border-plum bg-background print:hidden">
        <div className="mx-auto flex h-14 w-full max-w-xl items-center justify-end px-4 sm:px-5 lg:max-w-4xl">
          <button
            type="button"
            onClick={leavePageFast}
            aria-label="Leave page. Opens Google."
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-red-700 px-4 text-[14px] font-bold text-white hover:bg-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <X aria-hidden="true" className="h-4 w-4" />
            Leave page
          </button>
        </div>
      </div>
      {/* Keeps the bar from covering the header. */}
      <div aria-hidden="true" className="h-14 print:hidden" />
    </>
  );
}
