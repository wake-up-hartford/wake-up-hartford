import { jsPDF } from "jspdf";
import { CRISIS_WORDS } from "@/lib/crisis-help";
import { dateLocale, translator } from "@/lib/spanish";
import resources from "@/data/ct-resources.json";
import { NAVIGATOR_CREDIT, NAVIGATOR_URL, type PlanResource, type PlanShape, type StepRow } from "@/lib/plan-types";
import { SITE_HOST } from "@/lib/site";

type Resource = (typeof resources)[number];

const resourceMap = new Map(resources.map((r) => [r.id, r]));

export function findResource(id: string | null): Resource | null {
  if (!id) return null;
  return resourceMap.get(id) ?? null;
}

// Uses the resource getPlan resolved on the server, or our own list for
// steps that don't carry one.
function stepResource(step: StepRow): Pick<PlanResource, "name" | "phone" | "website" | "detailsUrl" | "source"> | null {
  if (step.resource !== undefined) return step.resource;
  const r = findResource(step.resource_id);
  return r
    ? { name: r.name, phone: r.phone && r.phone !== "n/a" ? r.phone : null, website: r.url || null, detailsUrl: null, source: "local" }
    : null;
}

export interface PlanPdfInput {
  plan: PlanShape;
  steps: StepRow[];
  generatedAt?: string | null;
}

/** The Wake Up Hartford logo as a JPEG data URL, sized for the PDF (see loadPdfLogo). */
export interface PdfLogo {
  dataUrl: string;
  width: number;
  height: number;
}

// The logo file is large (1600 x 600 PNG), so shrink it onto a white background
// before it goes in the PDF. Done once per page load.
let logoPromise: Promise<PdfLogo | null> | null = null;
export function loadPdfLogo(src: string): Promise<PdfLogo | null> {
  logoPromise ??= new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const width = 480;
        const height = Math.round((img.naturalHeight / img.naturalWidth) * width);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(null);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve({ dataUrl: canvas.toDataURL("image/jpeg", 0.9), width, height });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
  return logoPromise;
}

export function generatePlanPdf({ plan, steps, generatedAt }: PlanPdfInput, logo?: PdfLogo | null): Blob {
  const lang = plan.language ?? "en";
  const t = translator(lang);
  const doc = new jsPDF({ unit: "pt", format: "letter", orientation: "portrait" });
  const margin = 40;
  let y = margin;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const maxY = pageHeight - margin;
  const lineWidth = pageWidth - margin * 2;

  const addText = (text: string, opts: { size?: number; bold?: boolean; color?: string; lineHeight?: number } = {}) => {
    const { size = 11, bold = false, color = "#000000", lineHeight = 1.4 } = opts;
    doc.setFontSize(size);
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setTextColor(color);
    const split = doc.splitTextToSize(text, lineWidth);
    const neededHeight = split.length * size * lineHeight;
    if (y + neededHeight > maxY) {
      doc.addPage();
      y = margin;
    }
    doc.text(split, margin, y);
    y += neededHeight;
  };

  // Header: the logo, or the name if the logo couldn't load.
  if (logo) {
    const logoHeight = 48;
    const logoWidth = (logo.width / logo.height) * logoHeight;
    doc.addImage(logo.dataUrl, "JPEG", margin, y - 12, logoWidth, logoHeight);
    y += logoHeight + 14;
    addText(t("Your 30-Day Plan"), { size: 16, bold: true, lineHeight: 1.3 });
  } else {
    addText(`Wake Up Hartford — ${t("Your 30-Day Plan")}`, { size: 16, bold: true, lineHeight: 1.3 });
  }
  y += 6;
  if (generatedAt) {
    addText(t("Made {date}", { date: new Date(generatedAt).toLocaleDateString(dateLocale(lang), { month: "long", day: "numeric", year: "numeric" }) }), {
      size: 10,
      color: "#444444",
    });
    y += 6;
  }

  addText(plan.priority_summary, { size: 11, lineHeight: 1.5 });
  y += 12;

  // Crisis flags
  if (plan.crisis_flags && plan.crisis_flags.length > 0) {
    const words = CRISIS_WORDS[lang];
    addText(words.heading, { size: 13, bold: true });
    y += 4;
    for (const flag of plan.crisis_flags) {
      addText(`• ${flag.note}`, { size: 10 });
      addText(`  ${words.hotline}: ${flag.hotline}`, { size: 10, bold: true });
      y += 4;
    }
    y += 8;
  }

  // Progress summary
  const total = steps.length;
  const done = steps.filter((s) => s.completed_at).length;
  addText(t("Progress: {done} of {total} steps done", { done, total }), { size: 11, bold: true });
  y += 16;

  // Steps by week
  const stepsByWeek = new Map<number, StepRow[]>();
  for (const s of steps) {
    const arr = stepsByWeek.get(s.week) ?? [];
    arr.push(s);
    stepsByWeek.set(s.week, arr);
  }

  for (let week = 1; week <= 4; week++) {
    const weekMeta = plan.weeks.find((w) => w.week === week);
    const weekSteps = stepsByWeek.get(week) ?? [];
    if (!weekMeta && weekSteps.length === 0) continue;

    addText(`${t("Week {week}", { week })}${weekMeta?.focus ? ` — ${weekMeta.focus}` : ""}`, { size: 13, bold: true });
    y += 6;

    if (weekSteps.length === 0) {
      addText(t("No steps for this week."), { size: 10, color: "#666666" });
      y += 12;
      continue;
    }

    for (const step of weekSteps) {
      const doneMark = step.completed_at ? "[x]" : "[ ]";
      addText(`${doneMark} ${step.title}`, { size: 11, bold: true });
      if (step.detail) {
        addText(step.detail, { size: 10, color: "#333333" });
      }
      const resource = stepResource(step);
      if (resource) {
        const info = [
          `${t("Resource:")} ${resource.name}`,
          resource.phone ? `${t("Phone:")} ${resource.phone}` : null,
          resource.website ? `${t("Website:")} ${resource.website}` : null,
        ]
          .filter(Boolean)
          .join("  ");
        addText(info, { size: 9, color: "#444444" });
        if (resource.detailsUrl) {
          addText(`Details on Hartford Navigator: ${resource.detailsUrl}`, { size: 9, color: "#444444" });
        }
      }
      y += 8;
    }
    y += 12;
  }

  // Hartford Navigator asks for this credit wherever its listings appear.
  if (steps.some((s) => s.resource?.source === "navigator")) {
    addText(`${NAVIGATOR_CREDIT} (${NAVIGATOR_URL.replace("https://", "")}).`, { size: 9, color: "#444444" });
  }

  // Footer
  const footer = t("Made with Wake Up Hartford ({site}), a free tool from the NAACP Greater Hartford Branch.", { site: SITE_HOST });
  doc.setFontSize(9);
  doc.setTextColor("#666666");
  const footerSplit = doc.splitTextToSize(footer, lineWidth);
  const footerY = pageHeight - margin - footerSplit.length * 9;
  doc.text(footerSplit, margin, footerY);

  return doc.output("blob");
}
