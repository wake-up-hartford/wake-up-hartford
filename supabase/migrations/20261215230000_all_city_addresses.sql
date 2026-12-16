-- Lets people look up every Hartford address, not only those with a code
-- enforcement case or a 311 request.
--
-- The nightly refresh now also loads the city's Address Points: every street
-- address, with the parcel it sits on. apply_city_refresh() adds those
-- addresses, and every parcel's own address, to hartford_addresses.
--
-- One property can have several addresses (138 and 140 Whitney St), and the
-- city may file its records under any of them. property_records() finds the
-- others, so a report never says "nothing on record" when there is.
--
-- This file only sets things up. The new addresses arrive with the next run of
-- .github/workflows/refresh-city-data.yml.

-- All address points, replaced each night.
CREATE TABLE IF NOT EXISTS public.hartford_address_points (
  norm_address text NOT NULL,
  parcel_id text NOT NULL,
  PRIMARY KEY (norm_address, parcel_id)
);

-- Holding table: one night's download, before it is checked and swapped in.
CREATE TABLE IF NOT EXISTS public.city_refresh_address_points (
  norm_address text NOT NULL,
  parcel_id text NOT NULL
);

ALTER TABLE public.hartford_address_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.city_refresh_address_points ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.hartford_address_points, public.city_refresh_address_points FROM anon, authenticated;
GRANT ALL ON public.hartford_address_points, public.city_refresh_address_points TO service_role;

CREATE INDEX IF NOT EXISTS hartford_addresses_gis_pin_idx ON public.hartford_addresses (gis_pin);
CREATE INDEX IF NOT EXISTS hartford_addresses_owner_name_idx ON public.hartford_addresses (owner_name);

-- Other addresses at the same property that have city records, those with the
-- most open code violations first.
CREATE OR REPLACE FUNCTION public.property_records(pin text, except_address text, since date)
RETURNS TABLE (norm_address text, open_violations integer, complaints integer)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  WITH counted AS (
    SELECT h.norm_address,
           (SELECT count(*) FROM hartford_code_violations v WHERE v.norm_address = h.norm_address)
             + (SELECT count(*) FROM hartford_311_complaints c WHERE c.norm_address = h.norm_address) AS records,
           (SELECT count(*)::integer FROM hartford_code_violations v
             WHERE v.norm_address = h.norm_address AND v.status NOT ILIKE 'Closed%') AS open_violations,
           (SELECT count(*)::integer FROM hartford_311_complaints c
             WHERE c.norm_address = h.norm_address AND c.opened_at >= since) AS complaints
    FROM hartford_addresses h
    WHERE h.gis_pin = pin AND h.norm_address <> except_address
  )
  SELECT c.norm_address, c.open_violations, c.complaints
  FROM counted c
  WHERE c.records > 0
  ORDER BY c.open_violations DESC, c.complaints DESC, c.records DESC, c.norm_address;
$$;

-- Everything under one exact owner name. A property with several addresses
-- counts once. Units count only where the city lists this owner as the only one.
CREATE OR REPLACE FUNCTION public.owner_portfolio(owner text, since date)
RETURNS TABLE (properties integer, open_violations integer, complaints integer, units integer)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  WITH owned AS (
    SELECT norm_address, gis_pin, living_units, owner_source
    FROM hartford_addresses
    WHERE owner_name = owner
  )
  SELECT
    (SELECT count(DISTINCT coalesce(gis_pin, norm_address))::integer FROM owned),
    (SELECT count(*)::integer FROM hartford_code_violations v
      JOIN owned o ON o.norm_address = v.norm_address WHERE v.status NOT ILIKE 'Closed%'),
    (SELECT count(*)::integer FROM hartford_311_complaints c
      JOIN owned o ON o.norm_address = c.norm_address WHERE c.opened_at >= since),
    (SELECT sum(b.living_units)::integer FROM (
      SELECT gis_pin, max(living_units) AS living_units FROM owned
      WHERE gis_pin IS NOT NULL AND owner_source = 'assessor' GROUP BY gis_pin
    ) b);
$$;

REVOKE ALL ON FUNCTION public.property_records(text, text, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.owner_portfolio(text, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.property_records(text, text, date) TO service_role;
GRANT EXECUTE ON FUNCTION public.owner_portfolio(text, date) TO service_role;

-- Empties the holding tables before a new download.
CREATE OR REPLACE FUNCTION public.start_city_refresh()
RETURNS void
LANGUAGE sql
SET search_path = public
AS $$
  TRUNCATE public.city_refresh_violations, public.city_refresh_311, public.city_refresh_parcels,
    public.city_refresh_address_points;
$$;

-- The old version is replaced by one that also takes address points.
DROP FUNCTION IF EXISTS public.apply_city_refresh(integer, integer, integer, numeric);

-- Checks the night's download and swaps it in, all in one transaction: if any
-- check fails, nothing changes and residents keep the last good copy.
CREATE OR REPLACE FUNCTION public.apply_city_refresh(
  expected_violations integer,
  expected_311 integer,
  expected_parcels integer,
  min_share numeric DEFAULT 0.95,
  expected_address_points integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public
SET statement_timeout = '5min'
AS $$
DECLARE
  staged_violations integer;
  staged_311 integer;
  staged_parcels integer;
  staged_points integer;
  current_violations integer;
  current_parcels integer;
  current_points integer;
  new_addresses integer;
  new_listed_addresses integer;
  requests_upserted integer;
  linked_by_parcel_id integer;
  linked_by_point integer;
  linked_by_address integer;
  assessor_owners integer;
  result jsonb;
BEGIN
  SELECT count(*) INTO staged_violations FROM city_refresh_violations;
  SELECT count(*) INTO staged_311 FROM city_refresh_311;
  SELECT count(*) INTO staged_parcels FROM city_refresh_parcels;
  SELECT count(*) INTO staged_points FROM city_refresh_address_points;
  SELECT count(*) INTO current_violations FROM hartford_code_violations;
  SELECT count(*) INTO current_parcels FROM hartford_parcels;
  SELECT count(*) INTO current_points FROM hartford_address_points;

  -- The holding tables must hold exactly what the script downloaded.
  IF staged_violations <> expected_violations OR staged_311 <> expected_311
     OR staged_parcels <> expected_parcels THEN
    RAISE EXCEPTION 'Holding tables are incomplete: % of % code violations, % of % 311 requests, % of % parcels',
      staged_violations, expected_violations, staged_311, expected_311, staged_parcels, expected_parcels;
  END IF;

  IF staged_points <> coalesce(expected_address_points, 0) THEN
    RAISE EXCEPTION 'Holding tables are incomplete: % of % address points',
      staged_points, coalesce(expected_address_points, 0);
  END IF;

  -- A sharp drop usually means a broken download, not a real change.
  IF staged_violations < current_violations * min_share THEN
    RAISE EXCEPTION 'Only % code violations downloaded, under % of the % on file',
      staged_violations, min_share, current_violations;
  END IF;
  IF staged_parcels < current_parcels * min_share THEN
    RAISE EXCEPTION 'Only % parcels downloaded, under % of the % on file',
      staged_parcels, min_share, current_parcels;
  END IF;

  IF expected_address_points IS NOT NULL AND staged_points < current_points * min_share THEN
    RAISE EXCEPTION 'Only % address points downloaded, under % of the % on file',
      staged_points, min_share, current_points;
  END IF;

  -- New addresses first: both record tables point at hartford_addresses.
  INSERT INTO hartford_addresses (norm_address, display_address)
  SELECT DISTINCT norm_address, norm_address
  FROM (
    SELECT norm_address FROM city_refresh_violations
    UNION ALL
    SELECT norm_address FROM city_refresh_311
  ) a
  ON CONFLICT (norm_address) DO NOTHING;
  GET DIAGNOSTICS new_addresses = ROW_COUNT;

  -- The owner named on each address's most recent code enforcement case.
  UPDATE hartford_addresses h
  SET code_owner_name = o.owner_name
  FROM (
    SELECT DISTINCT ON (norm_address) norm_address, owner_name
    FROM city_refresh_violations
    WHERE owner_name IS NOT NULL AND btrim(owner_name) <> ''
    ORDER BY norm_address, opened_at DESC NULLS LAST
  ) o
  WHERE h.norm_address = o.norm_address
    AND h.code_owner_name IS DISTINCT FROM o.owner_name;

  -- The city's code enforcement file covers 2020 to now, so it replaces ours.
  DELETE FROM hartford_code_violations WHERE true;
  INSERT INTO hartford_code_violations
    (norm_address, case_number, description, status, opened_at, closed_at, dept_division, record_type, parcel_id)
  SELECT norm_address, case_number, description, status, opened_at, closed_at, dept_division, record_type, parcel_id
  FROM city_refresh_violations;

  -- 311 files are yearly: add new requests and update existing ones.
  -- Older years stay in our table.
  INSERT INTO hartford_311_complaints
    (norm_address, request_number, type, status, department, opened_at, parcel_id)
  SELECT DISTINCT ON (request_number)
    norm_address, request_number, type, status, department, opened_at, parcel_id
  FROM city_refresh_311
  ORDER BY request_number
  ON CONFLICT (request_number) DO UPDATE SET
    norm_address = EXCLUDED.norm_address,
    type = EXCLUDED.type,
    status = EXCLUDED.status,
    department = EXCLUDED.department,
    opened_at = EXCLUDED.opened_at,
    parcel_id = EXCLUDED.parcel_id
  WHERE (hartford_311_complaints.norm_address, hartford_311_complaints.type, hartford_311_complaints.status,
         hartford_311_complaints.department, hartford_311_complaints.opened_at, hartford_311_complaints.parcel_id)
    IS DISTINCT FROM
        (EXCLUDED.norm_address, EXCLUDED.type, EXCLUDED.status, EXCLUDED.department, EXCLUDED.opened_at, EXCLUDED.parcel_id);
  GET DIAGNOSTICS requests_upserted = ROW_COUNT;

  -- Parcels: the city's file is complete, so it replaces ours.
  DELETE FROM hartford_parcels WHERE true;
  INSERT INTO hartford_parcels
  SELECT DISTINCT ON (parcel_number) * FROM city_refresh_parcels ORDER BY parcel_number;

  -- Address points: the city's file is complete, so it replaces ours. An
  -- older copy of the script doesn't send any; then we keep what we have.
  IF expected_address_points IS NOT NULL THEN
    DELETE FROM hartford_address_points a
    WHERE NOT EXISTS (
      SELECT 1 FROM city_refresh_address_points n
      WHERE n.norm_address = a.norm_address AND n.parcel_id = a.parcel_id
    );
    INSERT INTO hartford_address_points (norm_address, parcel_id)
    SELECT DISTINCT norm_address, parcel_id FROM city_refresh_address_points
    ON CONFLICT DO NOTHING;
  END IF;

  -- The property (GIS_PIN) each address point sits on. A point names a parcel
  -- number, or now and then the GIS_PIN itself.
  CREATE TEMP TABLE point_building ON COMMIT DROP AS
  SELECT a.norm_address, p.gis_pin
  FROM hartford_address_points a
  JOIN hartford_parcels p ON p.parcel_number = a.parcel_id
  WHERE p.gis_pin IS NOT NULL
  UNION ALL
  SELECT a.norm_address, a.parcel_id
  FROM hartford_address_points a
  WHERE NOT EXISTS (SELECT 1 FROM hartford_parcels p WHERE p.parcel_number = a.parcel_id)
    AND EXISTS (SELECT 1 FROM hartford_parcels p WHERE p.gis_pin = a.parcel_id);

  -- Every other address in the city, so people can look up a home that has no
  -- code enforcement case or 311 request.
  INSERT INTO hartford_addresses (norm_address, display_address)
  SELECT DISTINCT norm_address, norm_address
  FROM (
    SELECT norm_address FROM point_building
    UNION ALL
    SELECT norm_address FROM hartford_parcels WHERE gis_pin IS NOT NULL
  ) a
  WHERE norm_address ~ '^[1-9]'
  ON CONFLICT (norm_address) DO NOTHING;
  GET DIAGNOSTICS new_listed_addresses = ROW_COUNT;

  -- Link each address to one building (GIS_PIN).
  CREATE TEMP TABLE address_building ON COMMIT DROP AS
  WITH record_ids AS (
    SELECT norm_address, parcel_id FROM hartford_code_violations WHERE parcel_id IS NOT NULL
    UNION ALL
    SELECT norm_address, parcel_id FROM hartford_311_complaints WHERE parcel_id IS NOT NULL
  ),
  record_buildings AS (
    -- A record's parcel ID is usually a parcel number (a unit, a house or a
    -- condo association); now and then it is the building's GIS_PIN itself.
    SELECT r.norm_address, p.gis_pin
    FROM record_ids r
    JOIN hartford_parcels p ON p.parcel_number = r.parcel_id
    WHERE p.gis_pin IS NOT NULL
    UNION ALL
    SELECT r.norm_address, r.parcel_id
    FROM record_ids r
    WHERE NOT EXISTS (SELECT 1 FROM hartford_parcels p WHERE p.parcel_number = r.parcel_id)
      AND EXISTS (SELECT 1 FROM hartford_parcels p WHERE p.gis_pin = r.parcel_id)
  ),
  by_parcel_id AS (
    -- The building its records point to most often.
    SELECT DISTINCT ON (norm_address) norm_address, gis_pin, 'parcel_id'::text AS parcel_match
    FROM record_buildings
    GROUP BY norm_address, gis_pin
    ORDER BY norm_address, count(*) DESC, gis_pin
  ),
  by_point AS (
    -- The building most of the city's address points put it at.
    SELECT DISTINCT ON (norm_address) norm_address, gis_pin, 'address_point'::text AS parcel_match
    FROM point_building
    GROUP BY norm_address, gis_pin
    ORDER BY norm_address, count(*) DESC, gis_pin
  ),
  by_address AS (
    -- The building with the most parcels at that street address.
    SELECT DISTINCT ON (p.norm_address) p.norm_address, p.gis_pin, 'address'::text AS parcel_match
    FROM hartford_parcels p
    WHERE p.norm_address IS NOT NULL AND p.gis_pin IS NOT NULL
    GROUP BY p.norm_address, p.gis_pin
    ORDER BY p.norm_address, count(*) DESC, p.gis_pin
  )
  SELECT h.norm_address,
         coalesce(i.gis_pin, pt.gis_pin, a.gis_pin) AS gis_pin,
         coalesce(i.parcel_match, pt.parcel_match, a.parcel_match) AS parcel_match
  FROM hartford_addresses h
  LEFT JOIN by_parcel_id i ON i.norm_address = h.norm_address
  LEFT JOIN by_point pt ON pt.norm_address = h.norm_address
  LEFT JOIN by_address a ON a.norm_address = h.norm_address;

  -- What each building looks like. Condo association records (CNDASC) are
  -- the building's common areas, not a home, so they are left out of the
  -- owner and unit counts.
  CREATE TEMP TABLE building ON COMMIT DROP AS
  WITH homes AS (
    SELECT * FROM hartford_parcels
    WHERE gis_pin IS NOT NULL AND coalesce(condo_number, '') <> 'CNDASC'
  ),
  owners AS (
    SELECT gis_pin,
           count(DISTINCT owner_name)::integer AS owner_count,
           min(owner_name) AS one_owner,
           min(mailing_address) AS one_mailing
    FROM homes
    WHERE owner_name IS NOT NULL
    GROUP BY gis_pin
  ),
  shape AS (
    SELECT gis_pin,
           min(year_built) FILTER (WHERE year_built > 1600) AS year_built,
           nullif(sum(coalesce(living_units, 0)), 0)::integer AS living_units,
           (count(*) > 1 OR bool_or(land_use ILIKE '%CONDO%')) AS is_condo
    FROM homes
    GROUP BY gis_pin
  )
  SELECT s.*, coalesce(o.owner_count, 0) AS owner_count, o.one_owner, o.one_mailing
  FROM shape s
  LEFT JOIN owners o ON o.gis_pin = s.gis_pin;

  -- Only rows that changed are written, which keeps the nightly run short.
  UPDATE hartford_addresses h
  SET gis_pin = n.gis_pin,
      parcel_match = n.parcel_match,
      year_built = n.year_built,
      living_units = n.living_units,
      is_condo = n.is_condo,
      owner_count = n.owner_count,
      owner_source = n.owner_source,
      owner_name = n.owner_name,
      owner_mailing_address = n.owner_mailing_address,
      owner_is_organization = n.owner_is_organization
  FROM (
    SELECT a.norm_address, ab.gis_pin, ab.parcel_match, b.year_built, b.living_units,
           coalesce(b.is_condo, false) AS is_condo,
           b.owner_count,
           CASE WHEN b.owner_count = 1 THEN 'assessor'
                WHEN a.code_owner_name IS NOT NULL THEN 'code_enforcement' END AS owner_source,
           CASE WHEN b.owner_count = 1 THEN b.one_owner
                ELSE coalesce(a.code_owner_name, a.owner_name) END AS owner_name,
           CASE WHEN b.owner_count = 1 THEN b.one_mailing END AS owner_mailing_address,
           CASE WHEN b.owner_count = 1 THEN is_organization_owner(b.one_owner) END AS owner_is_organization
    FROM hartford_addresses a
    JOIN address_building ab ON ab.norm_address = a.norm_address
    LEFT JOIN building b ON b.gis_pin = ab.gis_pin
  ) n
  WHERE h.norm_address = n.norm_address
    AND (h.gis_pin, h.parcel_match, h.year_built, h.living_units, h.is_condo,
         h.owner_count, h.owner_source, h.owner_name, h.owner_mailing_address, h.owner_is_organization)
      IS DISTINCT FROM
        (n.gis_pin, n.parcel_match, n.year_built, n.living_units, n.is_condo,
         n.owner_count, n.owner_source, n.owner_name, n.owner_mailing_address, n.owner_is_organization);

  SELECT count(*) FILTER (WHERE parcel_match = 'parcel_id'),
         count(*) FILTER (WHERE parcel_match = 'address_point'),
         count(*) FILTER (WHERE parcel_match = 'address'),
         count(*) FILTER (WHERE owner_source = 'assessor')
  INTO linked_by_parcel_id, linked_by_point, linked_by_address, assessor_owners
  FROM hartford_addresses;

  TRUNCATE city_refresh_violations, city_refresh_311, city_refresh_parcels, city_refresh_address_points;

  result := jsonb_build_object(
    'code_violations', staged_violations,
    'code_violations_before', current_violations,
    'requests_311_added_or_updated', requests_upserted,
    'parcels', staged_parcels,
    'address_points', staged_points,
    'new_addresses', new_addresses,
    'new_addresses_without_records', new_listed_addresses,
    'addresses_linked_by_parcel_id', linked_by_parcel_id,
    'addresses_linked_by_address_point', linked_by_point,
    'addresses_linked_by_street_address', linked_by_address,
    'addresses_with_assessor_owner', assessor_owners
  );
  INSERT INTO city_refresh_runs (outcome, detail) VALUES ('applied', result);
  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.apply_city_refresh(integer, integer, integer, numeric, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_city_refresh(integer, integer, integer, numeric, integer) TO service_role;
