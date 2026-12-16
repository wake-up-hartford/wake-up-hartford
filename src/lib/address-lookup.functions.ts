import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { normalizeAddress, STREET_TYPES } from "@/lib/normalize-address";
import { caseStatusText, type CaseResult } from "@/lib/code-cases";

export { normalizeAddress };

// Show the owner's mailing address (from the city's property records) when
// the owner is a person, not only when it's a company or organization.
// Whether to hide people's addresses is a decision for later; see
// "Owner mailing addresses for individual landlords" in docs/MIGRATION.md.
// Set to false to show company and organization addresses only.
const SHOW_INDIVIDUAL_OWNER_MAILING_ADDRESSES = true;

// True when the owner's mail goes to one of the property's own addresses in
// Hartford. Only house numbers are compared, because the city's mailing
// addresses spell streets differently ("115 N BEACON ST", "53 CLEVLAND AVE").
function mailGoesToProperty(mailing: string, propertyAddresses: string[]): boolean {
  const parts = mailing.toUpperCase().split(",").map((p) => p.trim());
  if (!parts.includes("HARTFORD")) return false;
  const houseNumber = (a: string) => a.match(/^\d+/)?.[0];
  const numbers = new Set(propertyAddresses.map(houseNumber).filter(Boolean));
  return parts.some((p) => numbers.has(houseNumber(p)));
}

function fmtDate(d: string | null | undefined): string {
  if (!d) return "";
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return String(d);
  return dt.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric", timeZone: "UTC" });
}

export type OtherAddress = {
  address: string;
  violationsOpen: number;
  otherOpen: number;
  complaints12mo: number;
};

export type LookupResult =
  | { status: "not_found"; query: string; normalized: string }
  | {
      status: "found";
      address: {
        display: string;
        normalized: string;
        owner: string | null;
        // "assessor" (the city's property records) or "code_enforcement".
        ownerSource: "assessor" | "code_enforcement" | null;
        // From the city's property records. Owners that are people are
        // included while SHOW_INDIVIDUAL_OWNER_MAILING_ADDRESSES is true.
        ownerMailingAddress: string | null;
        ownerIsOrganization: boolean;
        // False for a person who lives in their own single-family home. We
        // don't show their mailing address or offer a letter to a landlord.
        showLandlordContact: boolean;
      };
      // From the city's parcel records; null when the address isn't matched to one.
      building: {
        yearBuilt: number | null;
        units: number | null;
        isCondo: boolean;
        ownerCount: number;
      } | null;
      counts: {
        violationsOpen: number;
        // Open cases where the city hasn't confirmed a violation.
        otherOpen: number;
        closed12mo: number;
        noViolation12mo: number;
        complaints12mo: number;
        topComplaintType: string | null;
      };
      recentCases: { date: string; description: string; status: string; result: CaseResult }[];
      recent311: { date: string; type: string }[];
      // False when the city has no code case or 311 request at this address.
      hasRecords: boolean;
      // Other addresses at the same property that do have records, or null if
      // we couldn't check.
      sameProperty: OtherAddress[] | null;
      portfolio: {
        propertiesInHartford: number;
        totalOpenViolations: number;
        totalComplaints12mo: number;
        // Homes in buildings this owner solely owns, each building counted once; null if none are known.
        totalUnits: number | null;
      } | null;
    };

export const lookupHartfordAddress = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ query: z.string().min(1).max(200) }).parse(input))
  .handler(async ({ data }): Promise<LookupResult> => {
    const searched = normalizeAddress(data.query);
    if (!searched) return { status: "not_found", query: data.query, normalized: "" };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const addresses = () =>
      supabaseAdmin
        .from("hartford_addresses")
        .select("norm_address, display_address, owner_name, owner_source, owner_mailing_address, owner_is_organization, gis_pin, year_built, living_units, is_condo, owner_count");

    let { data: addr } = await addresses().eq("norm_address", searched).maybeSingle();

    // Someone may leave off "Street" or "Avenue". Open the full address if only one fits.
    if (!addr) {
      const { data: fits } = await addresses()
        .in("norm_address", STREET_TYPES.map((type) => `${searched} ${type}`))
        .limit(2);
      if (fits?.length === 1) addr = fits[0];
    }

    if (!addr) return { status: "not_found", query: data.query, normalized: searched };
    const normalized = addr.norm_address;

    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
    const cutoff = oneYearAgo.toISOString().slice(0, 10);

    // One row per case. Duplicates and cases entered by mistake are left out.
    const cases = () =>
      supabaseAdmin
        .from("hartford_code_cases")
        .select("case_number", { count: "exact", head: true })
        .eq("norm_address", normalized);

    const [violationsRes, otherOpenRes, closedRes, noViolationRes, recentCasesRes, complaintsRes, recent311Res] =
      await Promise.all([
        cases().eq("result", "violation"),
        cases().eq("result", "checking"),
        cases().in("result", ["fixed", "no_violation", "closed"]).gte("closed_at", cutoff),
        cases().eq("result", "no_violation").gte("closed_at", cutoff),
        supabaseAdmin
          .from("hartford_code_cases")
          .select("description, status, result, opened_at")
          .eq("norm_address", normalized)
          .neq("result", "error")
          .order("opened_at", { ascending: false, nullsFirst: false })
          .limit(5),
        // Complaint count and top category cover the last 12 months only.
        supabaseAdmin
          .from("hartford_311_complaints")
          .select("type", { count: "exact" })
          .eq("norm_address", normalized)
          .gte("opened_at", cutoff),
        supabaseAdmin
          .from("hartford_311_complaints")
          .select("type, opened_at")
          .eq("norm_address", normalized)
          .order("opened_at", { ascending: false, nullsFirst: false })
          .limit(5),
      ]);

    // top complaint type
    const typeCounts = new Map<string, number>();
    for (const c of complaintsRes.data ?? []) {
      const t = (c.type ?? "").trim();
      if (!t) continue;
      typeCounts.set(t, (typeCounts.get(t) ?? 0) + 1);
    }
    let top: string | null = null;
    let topN = 0;
    for (const [t, n] of typeCounts) if (n > topN) { top = t; topN = n; }

    // The city may file a property's records under any of its addresses.
    let sameProperty: OtherAddress[] | null = [];
    if (addr.gis_pin) {
      const { data: others, error } = await supabaseAdmin.rpc("property_records", {
        pin: addr.gis_pin,
        except_address: normalized,
        since: cutoff,
      });
      if (error) console.error("property_records failed", error.message);
      sameProperty = error
        ? null
        : (others ?? []).map((o) => ({
            address: o.norm_address,
            violationsOpen: o.open_violations,
            otherOpen: o.open_other,
            complaints12mo: o.complaints,
          }));
    }

    let showLandlordContact = true;
    if (
      addr.gis_pin &&
      addr.owner_is_organization === false &&
      addr.owner_mailing_address &&
      addr.living_units === 1 &&
      !addr.is_condo
    ) {
      const { data: own } = await supabaseAdmin
        .from("hartford_addresses")
        .select("norm_address")
        .eq("gis_pin", addr.gis_pin);
      const propertyAddresses = [normalized, ...(own ?? []).map((a) => a.norm_address)];
      showLandlordContact = !mailGoesToProperty(addr.owner_mailing_address, propertyAddresses);
    }

    // Portfolio rollup
    type Portfolio = NonNullable<Extract<LookupResult, { status: "found" }>["portfolio"]>;
    let portfolio: Portfolio | null = null;
    if (addr.owner_name) {
      const { data: totals, error } = await supabaseAdmin.rpc("owner_portfolio", {
        owner: addr.owner_name,
        since: cutoff,
      });
      if (error) console.error("owner_portfolio failed", error.message);
      const t = totals?.[0];
      if (t) {
        portfolio = {
          propertiesInHartford: t.properties,
          totalOpenViolations: t.open_violations,
          totalComplaints12mo: t.complaints,
          totalUnits: t.units,
        };
      }
    }

    return {
      status: "found",
      address: {
        display: addr.display_address,
        normalized: addr.norm_address,
        owner: addr.owner_name,
        ownerSource:
          addr.owner_source === "assessor" || addr.owner_source === "code_enforcement"
            ? addr.owner_source
            : null,
        ownerIsOrganization: addr.owner_is_organization === true,
        ownerMailingAddress:
          showLandlordContact && (addr.owner_is_organization || SHOW_INDIVIDUAL_OWNER_MAILING_ADDRESSES)
            ? addr.owner_mailing_address
            : null,
        showLandlordContact,
      },
      building: addr.gis_pin
        ? {
            yearBuilt: addr.year_built,
            units: addr.living_units,
            isCondo: addr.is_condo,
            ownerCount: addr.owner_count ?? 0,
          }
        : null,
      counts: {
        violationsOpen: violationsRes.count ?? 0,
        otherOpen: otherOpenRes.count ?? 0,
        closed12mo: closedRes.count ?? 0,
        noViolation12mo: noViolationRes.count ?? 0,
        complaints12mo: complaintsRes.count ?? 0,
        topComplaintType: top,
      },
      recentCases: (recentCasesRes.data ?? []).map((v) => {
        const result = (v.result ?? "unknown") as CaseResult;
        return {
          date: fmtDate(v.opened_at),
          description: v.description ?? "",
          status: caseStatusText(v.status, result),
          result,
        };
      }),
      recent311: (recent311Res.data ?? []).map((c) => ({
        date: fmtDate(c.opened_at),
        type: c.type ?? "",
      })),
      hasRecords: !!recentCasesRes.data?.length || !!recent311Res.data?.length,
      sameProperty,
      portfolio,
    };
  });

// What the city data covers: the year of the oldest record and the opening
// date of the newest, for code violations and 311 complaints. The nightly
// refresh moves these on, and the Your Home page shows them to residents.
export type CityDataDates = {
  violationsFrom: string;
  violationsThrough: string;
  complaintsFrom: string;
  complaintsThrough: string;
};

export const getCityDataDates = createServerFn({ method: "GET" }).handler(
  async (): Promise<CityDataDates> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const edge = async (
      table: "hartford_code_violations" | "hartford_311_complaints",
      ascending: boolean,
    ) => {
      const { data } = await supabaseAdmin
        .from(table)
        .select("opened_at")
        .not("opened_at", "is", null)
        .order("opened_at", { ascending })
        .limit(1);
      return data?.[0]?.opened_at ?? "";
    };
    const longDate = (d: string) =>
      d
        ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", {
            month: "long",
            day: "numeric",
            year: "numeric",
            timeZone: "UTC",
          })
        : "";
    const [vFirst, vLast, cFirst, cLast] = await Promise.all([
      edge("hartford_code_violations", true),
      edge("hartford_code_violations", false),
      edge("hartford_311_complaints", true),
      edge("hartford_311_complaints", false),
    ]);
    return {
      violationsFrom: vFirst.slice(0, 4),
      violationsThrough: longDate(vLast),
      complaintsFrom: cFirst.slice(0, 4),
      complaintsThrough: longDate(cLast),
    };
  },
);

export const suggestHartfordAddresses = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ query: z.string().max(200) }).parse(input))
  .handler(async ({ data }): Promise<{ display: string; normalized: string }[]> => {
    const q = data.query.trim();
    if (q.length < 2) return [];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const norm = normalizeAddress(q);
    const tokens = norm.split(" ").filter(Boolean);
    if (tokens.length === 0) return [];

    // Use prefix match on normalized address for fast, intuitive ordering.
    // Fall back to ilike for partial street name matches.
    let query = supabaseAdmin
      .from("hartford_addresses")
      .select("norm_address, display_address")
      .ilike("norm_address", `${norm}%`)
      .order("norm_address", { ascending: true })
      .limit(8);

    let { data: rows } = await query;

    if (!rows || rows.length === 0) {
      // Try contains match (for typing street name without number)
      const res = await supabaseAdmin
        .from("hartford_addresses")
        .select("norm_address, display_address")
        .ilike("norm_address", `%${norm}%`)
        .order("norm_address", { ascending: true })
        .limit(8);
      rows = res.data ?? [];
    }

    return (rows ?? []).map((r) => ({
      display: r.display_address,
      normalized: r.norm_address,
    }));
  });
