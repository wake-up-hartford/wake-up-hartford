-- New accounts used to be asked for a street address and ZIP code, saved
-- here. Nothing in the app read them, and sign-up stopped asking in December
-- 2026. Remove the saved addresses and the fields, so none are kept or
-- collected again.

ALTER TABLE public.profiles
  DROP COLUMN IF EXISTS street_address,
  DROP COLUMN IF EXISTS zip_code;
