import { useCallback, useEffect, useState } from "react";
import { generatePlanPdf, loadPdfLogo, type PlanPdfInput } from "@/lib/plan-pdf";
import { translator, type Lang } from "@/lib/spanish";
import wuwLogo from "@/assets/wake-up-hartford.png";

export type ShareVia = "text" | "email";

interface ShareOptions {
  title: string;
  text: string;
  filename: string;
  via: ShareVia;
  lang?: Lang;
}

interface SharePlanPdfState {
  loading: boolean;
  error: string | null;
}

function downloadPdf(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function openMailto(subject: string, body: string) {
  const href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  window.location.href = href;
}

function openSms(body: string) {
  window.location.href = `sms:?&body=${encodeURIComponent(body)}`;
}

export function useSharePlanPdf() {
  const [state, setState] = useState<SharePlanPdfState>({ loading: false, error: null });

  // Load the logo when the page opens. Phones only allow the share sheet right
  // after a tap, so the logo should be ready before someone taps Text or Email.
  useEffect(() => {
    void loadPdfLogo(wuwLogo);
  }, []);

  const share = useCallback(
    async (planData: PlanPdfInput | null, opts: ShareOptions) => {
      if (!planData) {
        setState({ loading: false, error: "Nothing to share." });
        return;
      }
      setState({ loading: true, error: null });

      try {
        // If the logo can't load, the PDF still works, with the name as text instead.
        const logo = await loadPdfLogo(wuwLogo);
        const blob = generatePlanPdf(planData, logo);
        const file = new File([blob], opts.filename, { type: "application/pdf" });
        const shareData: ShareData = { title: opts.title, text: opts.text, files: [file] };

        // Preferred path: the phone's share sheet with the PDF file (Messages, Mail, Gmail, etc).
        if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share(shareData);
          setState({ loading: false, error: null });
          return;
        }

        // Desktop / unsupported clients: download the PDF, then open a text or email to attach it to.
        downloadPdf(blob, opts.filename);
        const t = translator(opts.lang);
        if (opts.via === "text") {
          openSms(`${opts.text} ${t("I'll send you the PDF.")}`);
        } else {
          const body = `${opts.text}\n\n${t("I've downloaded my plan as a PDF; please attach it to this email if it wasn't added automatically.")}`;
          openMailto(opts.title, body);
        }
        setState({ loading: false, error: null });
      } catch (err) {
        // Closing the share sheet without sending isn't an error.
        if ((err as Error)?.name === "AbortError") {
          setState({ loading: false, error: null });
          return;
        }
        const message = (err as Error)?.message ?? "Couldn't prepare the PDF.";
        setState({ loading: false, error: message });
      }
    },
    [],
  );

  const reset = useCallback(() => {
    setState({ loading: false, error: null });
  }, []);

  return { ...state, share, reset };
}
