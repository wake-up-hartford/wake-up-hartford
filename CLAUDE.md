# Wake Up Hartford

A civic housing-conditions app for NAACP Greater Hartford. Hartford residents use it to look up conditions at their building and in their neighborhood, and to act on what they find. The project is migrating off Lovable.

## Audience and voice

- Write for Hartford residents: plain language and active voice.
- Prefer short sentences and everyday words over housing or legal jargon.

## Brand

- The look follows the Wake Up Wednesday site (redesigned December 2026): flat, square buttons and cards, dark header bands with a small gold label, ivory pages.
- Fonts: Inter (extra-bold capitals) for headings, DM Sans for body text. No script font.
- Colors (set in `src/styles.css`):
  - Purple `#721B9E` (action buttons)
  - Pink `#E7197B`
  - Gold `#FFBD2E` (labels on dark bands; dark text on gold buttons)
  - Blue `#24A7DF`
  - Ivory `#F7F6F3` page background, near-black `#101010` header bands

## Data

- Open Data Hartford: code enforcement records and 311 complaints.
- CT Data Collaborative: ACS and eviction data. ACS numbers are survey estimates with margins of error (the `...Moe` fields). Say a neighborhood is higher or lower than Connecticut, or rate it red, only when the gap is bigger than the two margins combined (`clearGap()` in `src/lib/neighborhood-indicators.ts`), and don't state the size of the gap. CTData asked for this in December 2026.
  - Neighborhood stories use no AI. Their sentences are in `src/lib/neighborhood-stories.ts`, filled in from the same numbers, with one saved recording each. After changing the words or the numbers, have someone read the stories in both languages, then run `scripts/record-neighborhood-stories.ts`.
- Your Home's city data (`hartford_addresses`, `hartford_code_violations`, `hartford_311_complaints`, `hartford_parcels`) is keyed by normalized street address (`norm_address`). Code violations and 311 requests are matched to an address by street address.
- Not every code enforcement case is a violation, and the city's file repeats a case for each unit it covers. Read cases from the `hartford_code_cases` view (one row per case), not `hartford_code_violations`, and call one a violation only when its `result` is `violation`. The database sets `result` from the city's status in `code_case_result()`.
- `hartford_addresses` holds every Hartford address, with or without records: those on code enforcement and 311 records, the city's Address Points (`hartford_address_points`) and each parcel's own address. An address with no records still gets a report. Say nothing is on record, never that the building has no problems.
- Some city records leave off the street type ("250 SOUTH WHITNEY") or double it ("194 WASHINGTON ST ST"). `apply_city_refresh()` moves their records to the full address every night, but only when exactly one full address fits and the parcel IDs don't point to another building. The lookup also opens the full address when someone leaves off "Street" and only one fits. The street types are listed in both places: `STREET_TYPES` in `src/lib/normalize-address.ts` and the newest `apply_city_refresh()` migration.
- The city can file one property's records under any of its addresses. `property_records()` finds the others at the same `gis_pin`, and the report links to them. `owner_portfolio()` counts properties, not addresses.
- Each address is linked to a building (`gis_pin`) from the city's Parcels dataset: first by the parcel IDs on its own records, then by its address point, then by street address. Condo units and the condo association share a building's GIS_PIN. The link gives year built, units, and the assessor's owner, which replaces the code enforcement owner where the building has one owner.
- Owner mailing addresses come from the parcels for every building with one owner. The app shows them for people as well as organizations; `SHOW_INDIVIDUAL_OWNER_MAILING_ADDRESSES` in `src/lib/address-lookup.functions.ts` switches people's addresses off (`owner_is_organization` in the database says which is which). The lookup already hides the mailing address, and Your Home the landlord letter button, when a person seems to live in their own single-family home (`showLandlordContact`). Whether to hide the rest is an open decision in `docs/MIGRATION.md`.
- These tables are saved copies, not a live feed. A nightly GitHub Actions job (`.github/workflows/refresh-city-data.yml`, running `scripts/refresh-city-data.ts`) refreshes them from data.hartford.gov: code enforcement cases, parcels and address points are replaced in full, 311 requests are added and updated by request number, new addresses are added, and every address is re-linked to its building. Address tidying lives in `src/lib/normalize-address.ts`, shared by the lookup and the refresh.
- CTData's Neighborhood Property Ownership Explorer traces a building's owner to the people and companies behind it. We only link to it; don't copy its names into the app, because some matches are best guesses. Take Action and About link to ctdata.org/housing-tool, which always opens an empty search. The owner card on Your Home links to the building at explorer.ctdata.org, only when one company or organization owns it.
  - To build that link, `src/lib/ctdata-ownership.functions.ts` checks the Explorer's street list (`explorer.ctdata.org/api/street`) on each lookup, because it lists many buildings under a range ("256-258 MATHER ST"). It tries the address, then the building's main address in `hartford_parcels`. With no match or no answer, the link opens the street.
  - That street list isn't an official API. CTData was asked in December 2026 whether this use is okay and whether the address will stay the same. It seems to limit requests that come too fast, so pause between them in tests.
- Resource listings come from Hartford Navigator (hfdnavigator.com), copied weekly into `navigator_resources` by `.github/workflows/import-navigator-resources.yml` (running `scripts/import-navigator-resources.ts`, which needs `NAVIGATOR_FEED_TOKEN`). The tables are server-only; read them through `src/lib/navigator-resources.ts`. Everything else comes from a short fixed list in `src/data/fixed-resources.ts` (statewide hotlines, Access Health CT, lawyer referral, Hartford 311, the voter lookup, the NAACP), which plans and Find Help both use. Don't add resources there that Navigator lists. Plan steps store Navigator listings as `nav:<id>` and fixed ones by their id; `src/data/ct-resources.json` is kept only so plans made before December 2026 still show their resources. Once the newest import's `feed_expires_at` passes, stop showing listing details and link to hfdnavigator.com. Wherever listings appear, show "Resource information from Hartford Navigator" linked to the site, and a "Details on Hartford Navigator" link on each listing.
- Crisis help (911, CT Safe Connect, 211, 988) is written by us in `src/lib/crisis-help.ts`, never left to the AI. Survey answers that need it are marked `crisis` in `src/routes/life.tsx`; if you reword an answer, update its mark too. People pick the areas they need help with first and are asked only about those, but `ALWAYS_ASKED` in that file (the safety question and two support questions) is asked of everyone so crisis help can't be skipped. Keep a crisis question there if you change it.
- Your Life asks about Spanish first. The Spanish for the survey, results page and plan page is in `src/lib/spanish.ts`, keyed by the exact English, and crisis help has its own in `src/lib/crisis-help.ts`. If you reword the English, update both. Answers are always saved in English. Have a fluent speaker check new Spanish.
- Shelters take new guests through 2-1-1. Find Help labels the ones whose Navigator listing says "2-1-1 referral only" under how to apply. The warming center note (`src/lib/shelter-intake.ts`) is for winter 2026-27 and stops after April 1, 2027; update it each fall.

## Stack

- TanStack Start with server functions (in `src/lib/*.functions.ts`); routes are in `src/routes`.
- Supabase (client in `src/integrations/supabase`).
- AI text: Gemini. This replaces Lovable's AI gateway, so don't add new code that uses the gateway.
- Audio: the Listen buttons use the voice built into the person's device (`src/components/ListenButton.tsx`), so there's no audio service, key or cost. The button is hidden when the device has no voice for the language.
- Scripts: `npm run dev`, `npm run build`, `npm run lint`, `npm run format`.

## Migration

- The migration plan lives in `docs/MIGRATION.md`.
- Read it before any migration work.
- Tick off each step in that file as you finish it.

## Rules

- Never commit secret keys. Put them in `.env.local`, which `.gitignore` already ignores.
- The NAACP email opt-in stays unchecked by default.
- Make each change on its own branch.
- Show the diff and wait for approval before committing.

## Environment

- Development is on Windows. Use PowerShell-compatible commands and Windows paths.
