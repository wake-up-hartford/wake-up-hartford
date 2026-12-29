import { useRef, useState } from "react";
import { Loader2, Mail, MessageSquare } from "lucide-react";
import { useSharePlanPdf, type ShareVia } from "@/hooks/use-share-plan-pdf";
import type { PlanPdfInput } from "@/lib/plan-pdf";
import { translator } from "@/lib/spanish";

type Props = {
  planData?: PlanPdfInput;
};

// Plans can only be opened by the person who made them, so we share the plan
// as a PDF rather than a link the other person couldn't open.
const SHARE_TITLE = "My 30-day plan";
const SHARE_TEXT = "Here's my 30-day plan from Wake Up Hartford. Can you help me follow through?";

export function SharePlanCard({ planData }: Props) {
  const lang = planData?.plan.language ?? "en";
  const t = translator(lang);
  const planPath = typeof window !== "undefined" ? window.location.pathname : "";
  const { share, loading, error } = useSharePlanPdf();
  const [sharingVia, setSharingVia] = useState<ShareVia | null>(null);
  const filename = useRef(`Wake-Up-Plan-${planPath.split("/").pop() || "plan"}.pdf`).current;

  const handleShare = async (via: ShareVia) => {
    setSharingVia(via);
    await share(planData ?? null, { title: t(SHARE_TITLE), text: t(SHARE_TEXT), filename, via, lang });
    setSharingVia(null);
  };

  const buttonClass =
    "inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent px-3 py-2.5 text-[13px] font-semibold text-accent-foreground hover:opacity-90 disabled:opacity-70";

  return (
    <div className="mt-6 rounded-2xl border border-border bg-card p-4 shadow-soft">
      <h3 className="mb-1 text-[15px] font-semibold text-card-foreground">{t("Share your plan")}</h3>
      <p className="mb-3 text-[14px] text-card-foreground">
        {t("Share with a family member, case manager or advocate who can help you follow through.")}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => handleShare("text")} disabled={loading || !planData} className={buttonClass}>
          {sharingVia === "text" ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageSquare className="h-4 w-4" />}
          {sharingVia === "text" ? t("Preparing PDF…") : t("Text")}
        </button>
        <button onClick={() => handleShare("email")} disabled={loading || !planData} className={buttonClass}>
          {sharingVia === "email" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
          {sharingVia === "email" ? t("Preparing PDF…") : t("Email")}
        </button>
      </div>
      {error && <p className="mt-2 text-[12px] text-destructive">{error}</p>}
    </div>
  );
}
