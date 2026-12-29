import { Link } from "@tanstack/react-router";
import { Printer, User } from "lucide-react";
import { translator, type Lang } from "@/lib/spanish";

type Props = {
  lang?: Lang;
  isAnonymous?: boolean;
};

export function PlanFooterActions({ lang = "en", isAnonymous }: Props) {
  const t = translator(lang);
  return (
    <>
      <button
        onClick={() => window.print()}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-5 py-3 text-[14px] font-semibold text-card-foreground shadow-soft hover:bg-amber-500 hover:text-white"
      >
        <Printer className="h-4 w-4" /> {t("Print this plan")}
      </button>

      {!isAnonymous && (
        <Link
          to="/profile"
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-card px-5 py-3 text-[14px] font-semibold text-card-foreground shadow-soft hover:bg-amber-500 hover:text-white"
        >
          <User className="h-4 w-4" /> {t("Go to my profile")}
        </Link>
      )}
    </>
  );
}
