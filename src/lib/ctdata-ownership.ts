// CT Data Collaborative's Neighborhood Property Ownership Explorer traces a
// building's owner to the people and companies behind it. We only link to it:
// some of its matches are best guesses, so don't copy its names into our pages.
export const OWNERSHIP_EXPLORER_URL = "https://www.ctdata.org/housing-tool/";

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

// The page above always opens an empty search, so this uses CTData's own address
// for the same tool. It opens the street, not the building: the Explorer lists
// many buildings under a range ("106-108"), and a single number finds nothing.
export function ownershipExplorerUrl(address: string): string {
  const query = new URLSearchParams({ street: explorerStreet(address), town: "Hartford" });
  return `https://explorer.ctdata.org/?${query}`;
}
