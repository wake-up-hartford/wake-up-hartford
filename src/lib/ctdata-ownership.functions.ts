import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { EXPLORER_ORIGIN, explorerStreet, matchExplorerBuilding } from "@/lib/ctdata-ownership";
import { normalizeAddress } from "@/lib/normalize-address";

const streetSchema = z.object({
  buildings: z.array(z.object({ house: z.string(), addr: z.string() })),
});

async function findOnStreet(address: string): Promise<string | null> {
  const street = explorerStreet(address);
  if (!street) return null;
  const query = new URLSearchParams({ street, town: "Hartford" });
  const res = await fetch(`${EXPLORER_ORIGIN}/api/street?${query}`, {
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return null;
  const list = streetSchema.safeParse(await res.json());
  return list.success ? matchExplorerBuilding(address, list.data.buildings) : null;
}

// The building's main address in the city's property records, which can be on
// another street: 11 Alden St is part of 149 Wethersfield Av.
async function mainAddress(address: string): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: row } = await supabaseAdmin
    .from("hartford_addresses")
    .select("gis_pin")
    .eq("norm_address", normalizeAddress(address))
    .maybeSingle();
  if (!row?.gis_pin) return null;
  // hartford_parcels isn't in the generated database types.
  const { data: parcels } = await (supabaseAdmin as unknown as SupabaseClient)
    .from("hartford_parcels")
    .select("norm_address")
    .eq("gis_pin", row.gis_pin)
    .order("norm_address")
    .limit(1)
    .returns<{ norm_address: string | null }[]>();
  return parcels?.[0]?.norm_address ?? null;
}

// Finds how CTData's Explorer lists a building, so we can link straight to it.
// Only street names are sent. Returns null if there's no clear match or CTData
// doesn't answer; the link then opens the street.
export const findExplorerBuilding = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ address: z.string().max(200) }).parse(input))
  .handler(async ({ data }): Promise<string | null> => {
    try {
      const listing = await findOnStreet(data.address);
      if (listing) return listing;
      const main = await mainAddress(data.address);
      return main && main !== data.address ? await findOnStreet(main) : null;
    } catch {
      return null;
    }
  });
