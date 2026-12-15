// CT Data Collaborative's Neighborhood Property Ownership Explorer traces a
// building's owner to the people and companies behind it. We only link to it:
// some of its matches are best guesses, so don't copy its names into our pages.
export const OWNERSHIP_EXPLORER_URL = "https://www.ctdata.org/housing-tool/";

// The page above always opens an empty search, so links to a building or street
// use CTData's own address for the same tool.
export const EXPLORER_ORIGIN = "https://explorer.ctdata.org";

// The street an address is on, spelled the way the Explorer spells it:
// "89 89-93 BARBOUR ST" -> "BARBOUR ST", "29 SOUTH WHITNEY ST" ->
// "S WHITNEY ST", "29 GIRARD AV" -> "GIRARD AVE".
export function explorerStreet(address: string): string {
  return address
    .toUpperCase()
    .replace(/^(\d\S*\s+)+/, "")
    .replace(/^(NORTH|SOUTH|EAST|WEST)(?= )/, (word) => word[0])
    .replace(/\bAV$/, "AVE")
    .trim();
}

export function explorerStreetUrl(address: string): string {
  const query = new URLSearchParams({ street: explorerStreet(address), town: "Hartford" });
  return `${EXPLORER_ORIGIN}/?${query}`;
}

// `listing` is the building's address as the Explorer lists it.
export function explorerBuildingUrl(listing: string): string {
  return `${EXPLORER_ORIGIN}/?${new URLSearchParams({ address: `${listing}, Hartford` })}`;
}

export type ExplorerBuilding = { house: string; addr: string };

// Finds an address in the Explorer's list for its street. Many buildings are
// listed under a range, so "256 MATHER ST" is "256-258 MATHER ST" there. Returns
// null when nothing fits or two listings fit equally well.
export function matchExplorerBuilding(address: string, buildings: ExplorerBuilding[]): string | null {
  const number = Number(address.match(/^\d+/)?.[0]);
  if (!number) return null;

  const matches: { addr: string; span: number }[] = [];
  for (const { house, addr } of buildings) {
    const range = house.match(/^(\d+)[A-Z]?(?:-(\d+)[A-Z]?)?$/i);
    if (!range) continue;
    const low = Number(range[1]);
    const high = Number(range[2] ?? low);
    // Odd and even numbers are on opposite sides of the street.
    if (number >= low && number <= high && (number - low) % 2 === 0) matches.push({ addr, span: high - low });
  }
  matches.sort((a, b) => a.span - b.span);
  if (!matches.length || matches[1]?.span === matches[0].span) return null;
  return matches[0].addr;
}
