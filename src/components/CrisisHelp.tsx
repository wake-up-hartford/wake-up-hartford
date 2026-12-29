import { AlertTriangle, MessageSquare, Phone } from "lucide-react";
import { CRISIS_WORDS, type CrisisItem, type CrisisLang } from "@/lib/crisis-help";

const digits = (number: string) => number.replace(/\D/g, "");
const BUTTON =
  "inline-flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-[14px] font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 focus-visible:ring-offset-2";

/** Crisis numbers to call or text, shown wherever someone may need help right away. */
export function CrisisHelp({
  items,
  lang = "en",
  className = "mb-5",
}: {
  items: CrisisItem[];
  lang?: CrisisLang;
  className?: string;
}) {
  if (items.length === 0) return null;
  const words = CRISIS_WORDS[lang];
  return (
    <div lang={lang} className={`rounded-2xl border-2 border-red-500/50 bg-red-50 p-4 ${className}`}>
      <div className="mb-2 flex items-center gap-2 text-red-700">
        <AlertTriangle aria-hidden="true" className="h-4 w-4" />
        <span className="text-[12px] font-semibold uppercase tracking-wider">
          {words.heading}
        </span>
      </div>
      <ul className="space-y-4">
        {items.map((item, i) => (
          <li key={i} className="text-[14px] leading-relaxed text-red-900">
            <p>{item.note}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {item.contacts.map((c) => (
                <span key={c.number} className="contents">
                  <a
                    href={`tel:${digits(c.number)}`}
                    className={`${BUTTON} bg-red-700 text-white hover:bg-red-800`}
                  >
                    <Phone aria-hidden="true" className="h-4 w-4 shrink-0" />
                    <span>
                      {lang === "es" && c.name && c.name !== c.number
                        ? `Llama a ${c.name}: `
                        : `${words.call} ${c.name && c.name !== c.number ? `${c.name}: ` : ""}`}
                      <span className="whitespace-nowrap">{c.number}</span>
                    </span>
                  </a>
                  {c.canText && (
                    <a
                      href={`sms:${digits(c.number)}`}
                      className={`${BUTTON} border border-red-700 bg-white text-red-700 hover:bg-red-100`}
                    >
                      <MessageSquare aria-hidden="true" className="h-4 w-4 shrink-0" />
                      {words.text} {c.number}
                    </a>
                  )}
                </span>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
