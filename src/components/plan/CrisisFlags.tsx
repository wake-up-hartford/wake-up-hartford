import { CrisisHelp } from "@/components/CrisisHelp";
import { itemsFromFlags, type CrisisFlag, type CrisisLang } from "@/lib/crisis-help";

export function CrisisFlags({ flags, lang }: { flags: CrisisFlag[]; lang?: CrisisLang }) {
  return <CrisisHelp items={itemsFromFlags(flags ?? [])} lang={lang} />;
}
