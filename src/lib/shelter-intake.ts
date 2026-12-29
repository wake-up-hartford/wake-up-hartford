// Connecticut shelters take new guests through 2-1-1 (Unified Intake), not by
// calling the shelter. These helpers let the app say so, and keep people from
// calling shelters one by one.
//
// Hartford Navigator confirmed in December 2026 that every shelter listing that
// works this way says "New guests by 2-1-1 referral only" under how to apply.
// Places that don't, such as Interval House (its own hotline), CPA Mart's House
// and the warming centers (walk-ins), leave it out.

const REFERRAL_ONLY = /\b2-?1-?1 referral only\b/i;

export function takesGuestsThrough211(howToApply: string | null | undefined): boolean {
  return REFERRAL_ONLY.test(howToApply ?? "");
}

// Hartford's warming centers for winter 2026-27 (Center Church and South Park
// Inn's No Freeze) are open until April 1, 2027, so our notes stop on their own.
// For the next winter, check with Hartford Navigator, then update this date and
// both WARMING_NOTEs.
const WARMING_SEASON_ENDS = Date.parse("2027-04-02T00:00:00-04:00");

export function warmingCentersOpen(now: number = Date.now()): boolean {
  return now < WARMING_SEASON_ENDS;
}

export const WARMING_NOTE =
  "Warming centers are different. This winter, two in Hartford let adults walk in overnight, through April 1.";

export const WARMING_NOTE_ES =
  "Los centros de calentamiento son diferentes. Este invierno, dos en Hartford reciben a adultos sin cita para pasar la noche, hasta el 1 de abril.";

export function isWarmingCenter(listing: { name: string }): boolean {
  return /\bwarming center\b/i.test(listing.name);
}
