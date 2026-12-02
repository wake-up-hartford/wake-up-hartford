import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { NavigatorHelpListing } from "@/lib/navigator-resources";

export type NavigatorHelpResult =
  | { status: "ok"; listings: NavigatorHelpListing[] }
  // Our weekly copy expired or never loaded: send people to hfdnavigator.com.
  | { status: "unavailable"; listings: [] };

// Hartford Navigator listings for the needs picked on the Find Help page.
export const findNavigatorHelp = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ tags: z.array(z.string().min(1).max(20)).max(20) }).parse(input),
  )
  .handler(async ({ data }): Promise<NavigatorHelpResult> => {
    const { getNavigatorFreshness, listNavigatorForHelp } = await import("@/lib/navigator-resources");
    const { fresh } = await getNavigatorFreshness();
    if (!fresh) return { status: "unavailable", listings: [] };
    return { status: "ok", listings: await listNavigatorForHelp(data.tags) };
  });
