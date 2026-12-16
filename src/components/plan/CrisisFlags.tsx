import { CrisisHelp } from "@/components/CrisisHelp";
import { itemsFromFlags, type CrisisFlag } from "@/lib/crisis-help";

export function CrisisFlags({ flags }: { flags: CrisisFlag[] }) {
  return <CrisisHelp items={itemsFromFlags(flags ?? [])} />;
}
