-- Hartford Navigator's resource listings (hfdnavigator.com), shared with
-- Wake Up Hartford by its founder. scripts/import-navigator-resources.ts
-- downloads the weekly feed into the holding table below, then calls
-- apply_navigator_import(), which checks it and swaps it in. The app reads
-- these rows on the server only; the listings are not open to the public API.

CREATE TABLE IF NOT EXISTS public.navigator_resources (
  id text PRIMARY KEY,                          -- Navigator's own id, stable across weeks
  url text NOT NULL,                            -- the listing's page on hfdnavigator.com
  name text NOT NULL,
  organization text,
  description text,
  categories text[] NOT NULL DEFAULT '{}',      -- Navigator's categories, as sent
  plan_domains text[] NOT NULL DEFAULT '{}',    -- our Stabilization Plan areas (housing, food, ...)
  help_tags text[] NOT NULL DEFAULT '{}',       -- our Find Help needs (housing, rent, ...)
  address text,
  city text,
  state text,
  zip text,
  phone text,
  website text,
  email text,
  hours text,
  cost text,
  how_to_apply text,
  tips text[] NOT NULL DEFAULT '{}',
  documents text[] NOT NULL DEFAULT '{}',
  service_languages text[] NOT NULL DEFAULT '{}',
  eligibility_text text,
  verified_at timestamptz,
  updated_at timestamptz
);
CREATE INDEX IF NOT EXISTS navigator_resources_plan_domains_idx ON public.navigator_resources USING gin (plan_domains);
CREATE INDEX IF NOT EXISTS navigator_resources_help_tags_idx ON public.navigator_resources USING gin (help_tags);

-- Holding table: one week's download, before it is checked and swapped in.
CREATE TABLE IF NOT EXISTS public.navigator_resources_staging (LIKE public.navigator_resources INCLUDING DEFAULTS);

-- One row per import attempt. The newest 'applied' row says how fresh the
-- listings are; once its expires_at passes, the app stops using them and
-- sends residents to hfdnavigator.com instead, as Navigator asks.
CREATE TABLE IF NOT EXISTS public.navigator_import_runs (
  id bigserial PRIMARY KEY,
  ran_at timestamptz NOT NULL DEFAULT now(),
  outcome text NOT NULL,                        -- 'applied' or 'failed'
  feed_generated_at timestamptz,
  feed_expires_at timestamptz,
  resource_count integer,
  detail jsonb
);

ALTER TABLE public.navigator_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.navigator_resources_staging ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.navigator_import_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.navigator_resources, public.navigator_resources_staging, public.navigator_import_runs
  FROM anon, authenticated;
GRANT ALL ON public.navigator_resources, public.navigator_resources_staging, public.navigator_import_runs
  TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.navigator_import_runs_id_seq TO service_role;

-- Empties the holding table before a new download.
CREATE OR REPLACE FUNCTION public.start_navigator_import()
RETURNS void
LANGUAGE sql
SET search_path = public
AS $$
  TRUNCATE public.navigator_resources_staging;
$$;

-- Checks the week's download and swaps it in, all in one transaction: if any
-- check fails, nothing changes and the app keeps the last good copy.
-- Replacing the whole list also drops listings Navigator no longer includes.
CREATE OR REPLACE FUNCTION public.apply_navigator_import(
  expected_count integer,
  feed_generated_at timestamptz,
  feed_expires_at timestamptz,
  min_share numeric DEFAULT 0.8
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  staged integer;
  current_count integer;
  added integer;
  removed integer;
  result jsonb;
BEGIN
  SELECT count(*) INTO staged FROM navigator_resources_staging;
  SELECT count(*) INTO current_count FROM navigator_resources;

  -- The holding table must hold exactly what the script downloaded.
  IF staged <> expected_count THEN
    RAISE EXCEPTION 'Holding table is incomplete: % of % resources', staged, expected_count;
  END IF;

  -- A sharp drop usually means a broken file, not a real change.
  IF staged < current_count * min_share THEN
    RAISE EXCEPTION 'Only % resources downloaded, under % of the % on file', staged, min_share, current_count;
  END IF;

  IF feed_expires_at IS NULL OR feed_expires_at <= now() THEN
    RAISE EXCEPTION 'The feed has already expired (%)', feed_expires_at;
  END IF;

  SELECT count(*) INTO added FROM navigator_resources_staging s
  WHERE NOT EXISTS (SELECT 1 FROM navigator_resources r WHERE r.id = s.id);
  SELECT count(*) INTO removed FROM navigator_resources r
  WHERE NOT EXISTS (SELECT 1 FROM navigator_resources_staging s WHERE s.id = r.id);

  DELETE FROM navigator_resources WHERE true;
  INSERT INTO navigator_resources SELECT * FROM navigator_resources_staging;
  TRUNCATE navigator_resources_staging;

  result := jsonb_build_object(
    'resources', staged,
    'resources_before', current_count,
    'added', added,
    'removed', removed,
    'feed_generated_at', feed_generated_at,
    'feed_expires_at', feed_expires_at
  );
  INSERT INTO navigator_import_runs (outcome, feed_generated_at, feed_expires_at, resource_count, detail)
  VALUES ('applied', feed_generated_at, feed_expires_at, staged, result);
  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.start_navigator_import() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_navigator_import() TO service_role;
REVOKE ALL ON FUNCTION public.apply_navigator_import(integer, timestamptz, timestamptz, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_navigator_import(integer, timestamptz, timestamptz, numeric) TO service_role;
