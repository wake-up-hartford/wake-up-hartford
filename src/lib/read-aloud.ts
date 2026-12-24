// Helpers for reading stories aloud with the device's own voice (ListenButton).
export type SpeechLanguage = "en" | "es";

export function splitSentences(text: string): string[] {
  return text
    .replace(/([.!?…])\s+/g, "$1\n")
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// Regions to prefer, best first. Any other region is still used if it's all there is.
const REGIONS: Record<SpeechLanguage, string[]> = {
  en: ["en-us"],
  es: ["es-us", "es-pr", "es-mx", "es-419"],
};

/** The device's best voice for a language, or null when it has none. */
export function pickVoice<V extends Pick<SpeechSynthesisVoice, "lang" | "name" | "default">>(
  voices: V[],
  language: SpeechLanguage,
): V | null {
  const score = (v: V) => {
    const lang = v.lang.toLowerCase().replace("_", "-");
    return (
      (REGIONS[language].includes(lang) ? 4 : 0) +
      // The more natural-sounding voices usually say so in their names.
      (/natural|premium|enhanced|google/i.test(v.name) ? 2 : 0) +
      (v.default ? 1 : 0)
    );
  };
  const matches = voices.filter(
    (v) => /^(en|es)\b/i.exec(v.lang.replace("_", "-"))?.[1].toLowerCase() === language,
  );
  return matches.reduce<V | null>((best, v) => (best && score(best) >= score(v) ? best : v), null);
}
