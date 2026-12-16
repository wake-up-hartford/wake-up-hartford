-- Not every code enforcement case is a violation: the city closes many with
-- "No Violation", and many open ones are still waiting for an inspection. The
-- city's file also repeats a case for each unit or parcel it covers.
-- This sorts the city's status into a result, so counts can tell them apart,
-- and the view below lists each case once.
--   violation     open, and the city recorded a violation, order, fine or lien
--   checking      open, but the status doesn't say the city found a violation
--   fixed         closed after the problem was corrected
--   no_violation  closed, and the city found no violation
--   closed        closed for another reason, such as no access to the building,
--                 or has a closed date though the status still reads as open
--   error         a duplicate, or entered by mistake; never shown or counted
--   unknown       no status recorded
-- When a status isn't clear, it must not end up as "violation".
CREATE OR REPLACE FUNCTION public.code_case_result(status text, closed_at date)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN status IS NULL OR btrim(status) = '' THEN 'unknown'
    WHEN status ILIKE '%entered in error%' OR status ILIKE '%duplicate%' THEN 'error'
    WHEN status ILIKE 'closed%' THEN CASE
      WHEN status ILIKE '%no violation%' OR status ILIKE '%unfounded%' THEN 'no_violation'
      WHEN status ILIKE '%violation corrected%' OR status ILIKE '%abated%'
        OR status ILIKE '%items removed%' OR status ILIKE '%placard released%'
        OR status ILIKE '%placard removed%' OR status ILIKE '%lien paid%' THEN 'fixed'
      ELSE 'closed'
    END
    WHEN closed_at IS NOT NULL THEN 'closed'
    -- "Issued" on its own is a vacate order or a placard.
    WHEN status ILIKE '%in violation%' OR status ILIKE 'nov issued%'
      OR status ILIKE 'citation issued%' OR btrim(status) ILIKE 'issued'
      OR status ILIKE '%vacate issued%' OR status ILIKE 'placard compliance required%'
      OR status ILIKE '%lien%' OR status ILIKE 'fines assessed%' THEN 'violation'
    ELSE 'checking'
  END;
$$;
REVOKE ALL ON FUNCTION public.code_case_result(text, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.code_case_result(text, date) TO service_role;

-- One row per case. Count cases here, not in hartford_code_violations.
CREATE OR REPLACE VIEW public.hartford_code_cases WITH (security_invoker = true) AS
  SELECT DISTINCT ON (norm_address, coalesce(case_number, id::text))
    norm_address, case_number, description, status, opened_at, closed_at,
    public.code_case_result(status, closed_at) AS result
  FROM public.hartford_code_violations
  ORDER BY norm_address, coalesce(case_number, id::text), id;
REVOKE ALL ON public.hartford_code_cases FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.hartford_code_cases TO service_role;

-- Other addresses at the same property that have city records, those with the
-- most open code violations first. open_other counts cases still being checked.
DROP FUNCTION IF EXISTS public.property_records(text, text, date);
CREATE FUNCTION public.property_records(pin text, except_address text, since date)
RETURNS TABLE (norm_address text, open_violations integer, open_other integer, complaints integer)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  WITH counted AS (
    SELECT h.norm_address,
           (SELECT count(*) FROM hartford_code_cases v
             WHERE v.norm_address = h.norm_address AND v.result <> 'error')
             + (SELECT count(*) FROM hartford_311_complaints c WHERE c.norm_address = h.norm_address) AS records,
           (SELECT count(*)::integer FROM hartford_code_cases v
             WHERE v.norm_address = h.norm_address AND v.result = 'violation') AS open_violations,
           (SELECT count(*)::integer FROM hartford_code_cases v
             WHERE v.norm_address = h.norm_address AND v.result = 'checking') AS open_other,
           (SELECT count(*)::integer FROM hartford_311_complaints c
             WHERE c.norm_address = h.norm_address AND c.opened_at >= since) AS complaints
    FROM hartford_addresses h
    WHERE h.gis_pin = pin AND h.norm_address <> except_address
  )
  SELECT c.norm_address, c.open_violations, c.open_other, c.complaints
  FROM counted c
  WHERE c.records > 0
  ORDER BY c.open_violations DESC, c.open_other DESC, c.complaints DESC, c.records DESC, c.norm_address;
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
    -- One address at a time, so it doesn't sort through every case in the city.
    (SELECT coalesce(sum(n.violations), 0)::integer FROM owned o
      CROSS JOIN LATERAL (SELECT count(*) AS violations FROM hartford_code_cases v
        WHERE v.norm_address = o.norm_address AND v.result = 'violation') n),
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
