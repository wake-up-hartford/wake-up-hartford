// Builds the plain-language neighborhood report card from the CT Data
// Collaborative dataset (2024 ACS 5-year estimates aggregated to Hartford's
// 17 neighborhoods). No network calls — the data ships with the app.
import {
  CONNECTICUT_STATS,
  HARTFORD_TOWN_STATS,
  getNeighborhoodStats,
  type GeoStats,
} from "@/data/hartford-neighborhood-data";

export type Indicator = {
  key: string;
  label: string;
  value: string;
  raw: number | null;
  severity: "good" | "watch" | "concern" | "neutral";
  note: string;
  stateAverage?: { value: string; raw: number | null; label: string } | null;
};

export type NeighborhoodIndicatorsResult = {
  name: string;
  population: number | null;
  indicators: Indicator[];
  error?: string;
};

export const DATA_SOURCE_LABEL =
  "CT Data Collaborative · 2024 American Community Survey 5-year estimates";

export const fmtPct = (v: number | null, decimals = 1) =>
  v == null ? "—" : `${v.toFixed(decimals)}%`;
const fmtInt = (v: number | null) =>
  v == null ? "—" : Math.round(v).toLocaleString();
export const fmtUSD = (v: number | null) =>
  v == null ? "—" : `$${Math.round(v).toLocaleString()}`;

function tier(
  v: number | null,
  good: number,
  concern: number,
  invert = false,
): Indicator["severity"] {
  if (v == null) return "neutral";
  if (invert) {
    if (v >= good) return "good";
    if (v <= concern) return "concern";
    return "watch";
  }
  if (v <= good) return "good";
  if (v >= concern) return "concern";
  return "watch";
}

export type PctKey =
  | "childPovertyPct"
  | "unemploymentPct"
  | "noHsDiplomaPct"
  | "uninsuredPct"
  | "pre1960Pct"
  | "severeRentPct"
  | "rentersPct";

// These are survey estimates. A gap is clear only when it's bigger than the two
// margins of error combined; otherwise the numbers could really be the same.
export function clearGap(n: GeoStats, ct: GeoStats, key: PctKey): "higher" | "lower" | null {
  const local = n[key];
  const state = ct[key];
  const localMoe = n[`${key}Moe`];
  const stateMoe = ct[`${key}Moe`];
  if (local == null || state == null || localMoe == null || stateMoe == null) return null;
  const gap = local - state;
  if (Math.abs(gap) <= Math.hypot(localMoe, stateMoe)) return null;
  return gap > 0 ? "higher" : "lower";
}

// For measures where lower is better. Red means clearly worse than the state, so
// a gap we can't be sure of is yellow. Clearly better than the state is green.
function pctTier(
  n: GeoStats,
  ct: GeoStats,
  key: PctKey,
  good: number,
  concern: number,
): Indicator["severity"] {
  const gap = clearGap(n, ct, key);
  if (gap === "lower") return "good";
  const severity = tier(n[key], good, concern);
  return severity === "concern" && gap !== "higher" ? "watch" : severity;
}

function pctSentence(
  n: GeoStats,
  ct: GeoStats,
  key: PctKey,
  measure: "rate" | "share",
  decimals = 1,
): string {
  const state = fmtPct(ct[key], decimals);
  if (n[key] == null) return `The Connecticut ${measure} is ${state}.`;
  const gap = clearGap(n, ct, key);
  if (gap) return `${gap === "higher" ? "Higher" : "Lower"} than the Connecticut ${measure} of ${state}.`;
  return `The Connecticut ${measure} is ${state}. These numbers are estimates, and this gap is too small to be sure about.`;
}

function incomeSentence(n: GeoStats, ct: GeoStats): string {
  const ctVal = ct.medianIncomeValue;
  if (n.medianIncomeValue == null || ctVal == null)
    return `Statewide median: ${fmtUSD(ctVal)}.`;
  const share = Math.round((n.medianIncomeValue / ctVal) * 100);
  return `Households here earn about ${share}¢ for every dollar a typical Connecticut household brings home (CT median ${fmtUSD(ctVal)}).`;
}

function avg(value: string, raw: number | null, label: string) {
  return { value, raw, label };
}

export function buildNeighborhoodIndicators(
  name: string,
): NeighborhoodIndicatorsResult {
  const n = getNeighborhoodStats(name);
  const ct = CONNECTICUT_STATS;
  if (!n) {
    return {
      name,
      population: null,
      indicators: [],
      error: `We don't have neighborhood data for "${name}".`,
    };
  }

  const indicators: Indicator[] = [
    {
      key: "population",
      label: "Total population",
      value: fmtInt(n.populationCount),
      raw: n.populationCount,
      severity: "neutral",
      note: "People living in this neighborhood (2024 ACS 5-year estimate).",
    },
    {
      key: "child_poverty",
      label: "Children in poverty",
      value: fmtPct(n.childPovertyPct),
      raw: n.childPovertyPct,
      severity: pctTier(n, ct, "childPovertyPct", 10, 25),
      note: "Share of children under 18 below the federal poverty line. That line is set far below what it costs to live in Connecticut.",
      stateAverage: avg(
        fmtPct(ct.childPovertyPct),
        ct.childPovertyPct,
        pctSentence(n, ct, "childPovertyPct", "rate"),
      ),
    },
    {
      key: "median_income",
      label: "of CT Median Household income",
      value:
        n.medianIncomeValue != null && ct.medianIncomeValue
          ? `${Math.round((n.medianIncomeValue / ct.medianIncomeValue) * 100)}%`
          : "—",
      raw: n.medianIncomeValue,
      severity: tier(n.medianIncomeValue, 90213, 60000, true),
      note: "This neighborhood's median household income as a share of Connecticut's median.",
      stateAverage: avg(
        fmtUSD(ct.medianIncomeValue),
        ct.medianIncomeValue,
        incomeSentence(n, ct),
      ),
    },
    {
      key: "median_income_usd",
      label: "Median household income",
      value: n.medianIncomeBand ?? fmtUSD(n.medianIncomeValue),
      raw: n.medianIncomeValue,
      severity: tier(n.medianIncomeValue, 90213, 60000, true),
      note: n.medianIncomeBand
        ? "Half of households earn more, half earn less. Reported as an income range for neighborhoods."
        : "Half of households earn more, half earn less.",
      stateAverage: avg(
        fmtUSD(ct.medianIncomeValue),
        ct.medianIncomeValue,
        `The Connecticut median is ${fmtUSD(ct.medianIncomeValue)}; the Hartford median is ${fmtUSD(HARTFORD_TOWN_STATS.medianIncomeValue)}.`,
      ),
    },
    {
      key: "unemployment",
      label: "Unemployment rate",
      value: fmtPct(n.unemploymentPct),
      raw: n.unemploymentPct,
      severity: pctTier(n, ct, "unemploymentPct", 4, 10),
      note: "Share of the labor force currently looking for work.",
      stateAverage: avg(
        fmtPct(ct.unemploymentPct),
        ct.unemploymentPct,
        pctSentence(n, ct, "unemploymentPct", "rate"),
      ),
    },
    {
      key: "no_hs",
      label: "Adults without a high school diploma",
      value: fmtPct(n.noHsDiplomaPct),
      raw: n.noHsDiplomaPct,
      severity: pctTier(n, ct, "noHsDiplomaPct", 8, 20),
      note: "Share of adults age 25+ who never finished high school.",
      stateAverage: avg(
        fmtPct(ct.noHsDiplomaPct),
        ct.noHsDiplomaPct,
        pctSentence(n, ct, "noHsDiplomaPct", "share"),
      ),
    },
    {
      key: "uninsured",
      label: "Uninsured residents",
      value: fmtPct(n.uninsuredPct),
      raw: n.uninsuredPct,
      severity: pctTier(n, ct, "uninsuredPct", 6, 15),
      note: "Share of people of all ages without health insurance.",
      stateAverage: avg(
        fmtPct(ct.uninsuredPct),
        ct.uninsuredPct,
        pctSentence(n, ct, "uninsuredPct", "rate"),
      ),
    },
    {
      key: "pre1960",
      label: "Old housing (pre-1960)",
      value: fmtPct(n.pre1960Pct, 0),
      raw: n.pre1960Pct,
      severity: pctTier(n, ct, "pre1960Pct", 20, 50),
      note: "Older homes are more likely to contain lead paint. Connecticut law requires landlords to keep homes safe and fit to live in.",
      stateAverage: avg(
        fmtPct(ct.pre1960Pct, 0),
        ct.pre1960Pct,
        pctSentence(n, ct, "pre1960Pct", "share", 0),
      ),
    },
    {
      key: "severe_rent",
      label: "Severe rent burden",
      value: fmtPct(n.severeRentPct),
      raw: n.severeRentPct,
      severity: pctTier(n, ct, "severeRentPct", 15, 30),
      note: "Renters spending more than half of their income on rent. A typical Hartford-area renter earns far less than it takes to afford a two-bedroom apartment.",
      stateAverage: avg(
        fmtPct(ct.severeRentPct),
        ct.severeRentPct,
        pctSentence(n, ct, "severeRentPct", "share"),
      ),
    },
    {
      key: "renter_share",
      label: "Renter share",
      value: fmtPct(n.rentersPct, 0),
      raw: n.rentersPct,
      severity: "neutral",
      note: "Share of occupied homes that are rented rather than owned.",
      stateAverage: avg(
        fmtPct(ct.rentersPct, 0),
        ct.rentersPct,
        pctSentence(n, ct, "rentersPct", "share", 0),
      ),
    },
  ];

  return { name: n.name, population: n.populationCount, indicators };
}
