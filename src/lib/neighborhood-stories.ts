// The neighborhood stories. Every sentence is written by us, in English and
// Spanish, and filled in with the neighborhood's numbers, so there's no AI to
// misquote one and the words always match the report card.
//
// Each story has one recording, saved in public/audio/neighborhoods. When the
// words or the Census numbers change, run scripts/record-neighborhood-stories.ts
// to make new recordings.
import { CONNECTICUT_STATS as CT, HARTFORD_TOWN_STATS, getNeighborhoodStats } from "@/data/hartford-neighborhood-data";
import { clearGap, fmtPct, fmtUSD, type PctKey } from "@/lib/neighborhood-indicators";

export type StoryLanguage = "en" | "es";

// `ct` is the comparison with Connecticut, such as ", compared with 5.6% statewide".
type Measure = { key: PctKey; decimals?: number; en: (n: string, ct: string) => string; es: (n: string, ct: string) => string };

// Lower is better for all of these, so "higher than the state" means worse.
const MEASURES: Measure[] = [
  {
    key: "childPovertyPct",
    en: (n, ct) => `The share of children living below the federal poverty line is ${n}${ct}.`,
    es: (n, ct) => `El porcentaje de niños que viven por debajo del nivel federal de pobreza es del ${n}${ct}.`,
  },
  {
    key: "unemploymentPct",
    en: (n, ct) => `The unemployment rate is ${n}${ct}.`,
    es: (n, ct) => `La tasa de desempleo es del ${n}${ct}.`,
  },
  {
    key: "noHsDiplomaPct",
    en: (n, ct) => `Among adults 25 and older, ${n} don't have a high school diploma${ct}.`,
    es: (n, ct) => `Entre los adultos de 25 años o más, el ${n} no tiene diploma de escuela secundaria${ct}.`,
  },
  {
    key: "uninsuredPct",
    en: (n, ct) => `The share of people without health insurance is ${n}${ct}.`,
    es: (n, ct) => `El porcentaje de personas sin seguro médico es del ${n}${ct}.`,
  },
  {
    key: "severeRentPct",
    en: (n, ct) => `Among renters, ${n} spend more than half of their income on rent${ct}.`,
    es: (n, ct) => `Entre los inquilinos, el ${n} gasta más de la mitad de sus ingresos en la renta${ct}.`,
  },
  {
    key: "pre1960Pct",
    decimals: 0,
    en: (n, ct) =>
      `The share of homes built before 1960 is ${n}${ct}. Older homes are more likely to contain lead paint, and state law requires landlords to keep homes safe and fit to live in.`,
    es: (n, ct) =>
      `El porcentaje de viviendas construidas antes de 1960 es del ${n}${ct}. Las viviendas viejas tienen más probabilidad de tener pintura con plomo, y la ley estatal exige que los dueños mantengan las viviendas seguras y en buenas condiciones para vivir.`,
  },
];

const WORDS = {
  en: {
    people: (name: string, n: string) => `${name} is home to ${n} people.`,
    income: (low: string, high: string, ct: string, hartford: string, cents: number) =>
      `The median household income is between ${low} and ${high}. Half of households earn more than the median, and half earn less. The median is ${hartford} in Hartford and ${ct} in Connecticut. For every dollar a typical Connecticut household brings home, a typical household here brings home about ${cents} cents.`,
    renters: (n: string, ct: string) => `Renters live in ${n} of occupied homes, compared with ${ct} across Connecticut.`,
    missing: (name: string) => `Most of the survey's numbers aren't available for ${name}.`,
    worse: (one: boolean) => (one ? "One number here is clearly worse than the state's." : "Some numbers here are clearly worse than the state's."),
    better: (one: boolean) => (one ? "One number here is clearly better than the state's." : "Some numbers here are clearly better than the state's."),
    close: (one: boolean) =>
      one
        ? "One number is too close to call. It comes from a survey, so it's an estimate, and the gap is too small to be sure about."
        : "Some numbers are too close to call. They come from a survey, so they're estimates, and these gaps are too small to be sure about.",
    versus: (ct: string, first: boolean) => `, compared with ${ct} ${first ? "across Connecticut" : "statewide"}`,
    closing: (name: string) => `These numbers show where ${name} has been left behind, not where its people fell short.`,
  },
  es: {
    people: (name: string, n: string) => `En ${name} viven ${n} personas.`,
    income: (low: string, high: string, ct: string, hartford: string, cents: number) =>
      `La mediana del ingreso por hogar está entre ${low} y ${high}. La mitad de los hogares gana más que la mediana y la otra mitad gana menos. La mediana es de ${hartford} en Hartford y de ${ct} en Connecticut. Por cada dólar que recibe un hogar típico de Connecticut, un hogar típico de aquí recibe unos ${cents} centavos.`,
    renters: (n: string, ct: string) => `En el ${n} de las viviendas ocupadas viven inquilinos, frente al ${ct} en todo Connecticut.`,
    missing: (name: string) => `La mayoría de los datos de la encuesta no están disponibles para ${name}.`,
    worse: (one: boolean) => (one ? "Un número de aquí es claramente peor que el del estado." : "Algunos números de aquí son claramente peores que los del estado."),
    better: (one: boolean) => (one ? "Un número de aquí es claramente mejor que el del estado." : "Algunos números de aquí son claramente mejores que los del estado."),
    close: (one: boolean) =>
      one
        ? "En un número, la diferencia es muy pequeña para estar seguros. Viene de una encuesta, así que es un estimado."
        : "En algunos números, la diferencia es muy pequeña para estar seguros. Vienen de una encuesta, así que son estimados.",
    versus: (ct: string, first: boolean) => `, frente al ${ct} ${first ? "en todo Connecticut" : "en el estado"}`,
    closing: (name: string) => `Estos números muestran dónde se ha dejado atrás a ${name}, no dónde ha fallado su gente.`,
  },
};

/** The story for one of Hartford's neighborhoods, in paragraphs. Null if we have no numbers for it. */
export function neighborhoodStory(name: string, language: StoryLanguage): string | null {
  const n = getNeighborhoodStats(name);
  if (!n || n.geographyType !== "Neighborhood" || n.populationCount == null) return null;
  const say = WORDS[language];

  const opening = [say.people(n.name, n.populationCount.toLocaleString("en-US"))];
  const band = /^(\$[\d,]+) to (\$[\d,]+)$/.exec(n.medianIncomeBand ?? "");
  if (band && n.medianIncomeValue != null && CT.medianIncomeValue) {
    opening.push(
      say.income(band[1], band[2], fmtUSD(CT.medianIncomeValue), fmtUSD(HARTFORD_TOWN_STATS.medianIncomeValue), Math.round((n.medianIncomeValue / CT.medianIncomeValue) * 100)),
    );
  }
  if (n.rentersPct != null) opening.push(say.renters(fmtPct(n.rentersPct, 0), fmtPct(CT.rentersPct, 0)));

  const known = MEASURES.filter((m) => n[m.key] != null);
  if (known.length < MEASURES.length / 2) opening.push(say.missing(n.name));

  const group = (gap: ReturnType<typeof clearGap>, intro: (one: boolean) => string): string[] => {
    const sentences = known
      .filter((m) => clearGap(n, CT, m.key) === gap)
      .map((m, i) => m[language](fmtPct(n[m.key], m.decimals), say.versus(fmtPct(CT[m.key], m.decimals), i === 0)));
    return sentences.length > 0 ? [[intro(sentences.length === 1), ...sentences].join(" ")] : [];
  };
  const worse = group("higher", say.worse);

  return [
    opening.join(" "),
    ...worse,
    ...group("lower", say.better),
    ...group(null, say.close),
    ...(worse.length > 0 ? [say.closing(n.name)] : []),
  ].join("\n\n");
}

// A short fingerprint of the words, so an old recording can't play with new words.
function fingerprint(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/** Where a story's recording lives. The file name changes whenever the words do. */
export function storyAudioPath(name: string, language: StoryLanguage, story: string): string {
  const slug = name.toLowerCase().replace(/[^a-z]+/g, "-");
  return `/audio/neighborhoods/${slug}-${language}-${fingerprint(story)}.mp3`;
}
