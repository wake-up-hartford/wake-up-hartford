// Connecticut shelters take new guests through 2-1-1 (Unified Intake), not by
// calling the shelter. These helpers mark emergency shelter listings so the app
// can say so, and keep people from calling shelters one by one.
//
// Matched by name, kept narrow on purpose: a listing is labeled only if its name
// says it's a shelter. Domestic violence shelters take people through CT Safe
// Connect instead, and warming centers may take walk-ins, so neither is labeled.

const SHELTER_NAME = /\bshelter\b/i;
const NOT_THROUGH_211 = /domestic violence|warming|no freeze/i;

export function isTwoOneOneShelter(listing: { name: string }): boolean {
  return SHELTER_NAME.test(listing.name) && !NOT_THROUGH_211.test(listing.name);
}
