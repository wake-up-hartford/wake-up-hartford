import { Calendar } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { dateLocale, translator, type Lang } from "@/lib/spanish";
import type { User } from "@supabase/supabase-js";

type Props = {
  lang?: Lang;
  user: User | null;
  generatedAt: string | null;
  prioritySummary: string;
  done: number;
  total: number;
};

export function PlanHeader({
  lang = "en",
  user,
  generatedAt,
  prioritySummary,
  done,
  total,
}: Props) {
  const t = translator(lang);
  // Greet people by first name when we know it. Guests get no greeting: "Friend,"
  // read oddly, and in English, in front of a Spanish plan.
  const meta = user?.user_metadata ?? {};
  const fullName = (meta.first_name || meta.full_name || meta.name || user?.email?.split("@")[0] || "") as string;
  const firstName = fullName.trim().split(/\s+/)[0];

  return (
    <div className="mb-5">
      <div className="flex items-start justify-between gap-3">
        <h1 className="font-display text-3xl leading-tight text-foreground">{t("Your 30-Day Plan")}</h1>
      </div>
      {generatedAt && (
        <p className="mt-1 inline-flex items-center gap-1 text-[12px] text-primary">
          <Calendar className="h-3 w-3" />
          {t("Made {date}", { date: new Date(generatedAt).toLocaleDateString(dateLocale(lang), { month: "long", day: "numeric", year: "numeric" }) })}
        </p>
      )}
      <p className="mt-3 text-[14px] leading-relaxed text-muted-foreground">
        {firstName ? (
          <>
            <span className="font-semibold text-foreground">{firstName}, </span>
            {prioritySummary.charAt(0).toLowerCase() + prioritySummary.slice(1)}
          </>
        ) : (
          prioritySummary
        )}
      </p>
      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-[12px] font-semibold uppercase tracking-wider text-pink">{t("{done} of {total} steps done", { done, total })}</span>
          <span className="text-[12px] font-semibold text-pink">{total ? Math.round((done / total) * 100) : 0}%</span>
        </div>
        <Progress value={total ? (done / total) * 100 : 0} className="h-2.5 bg-pink/15 [&>[role=progressbar]]:bg-pink" />
        <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
          <strong className="font-semibold text-foreground">{t("One step at a time. You don't have to do it all at once.")}</strong> {t("Check off each step when it's done. Change a week's date if you need more time.")}
        </p>
      </div>
    </div>
  );
}
