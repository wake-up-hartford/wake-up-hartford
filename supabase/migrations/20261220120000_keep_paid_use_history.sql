-- Keep paid-feature uses so the admin Analytics page can show uses and
-- estimated costs over time. claim_paid_use used to delete uses after 24
-- hours. Now it keeps them but clears who made each one after 24 hours, so
-- no per-person history builds up. The limits still count only the last
-- 24 hours.

CREATE OR REPLACE FUNCTION public.claim_paid_use(
  feature_name text, person uuid, person_limit integer, site_limit integer
)
RETURNS TABLE (result text, use_id bigint)
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  new_id bigint;
BEGIN
  -- One check at a time per feature, so requests sent together can't all pass.
  PERFORM pg_advisory_xact_lock(hashtextextended('paid_use:' || feature_name, 0));

  -- After a day, a use no longer needs to say who made it.
  UPDATE paid_feature_uses u SET user_id = NULL
    WHERE u.feature = feature_name
      AND u.user_id IS NOT NULL
      AND u.used_at < now() - interval '24 hours';

  IF (SELECT count(*) FROM paid_feature_uses u
      WHERE u.feature = feature_name AND u.user_id = person
        AND u.used_at >= now() - interval '24 hours') >= person_limit THEN
    RETURN QUERY SELECT 'person'::text, NULL::bigint;
    RETURN;
  END IF;
  IF (SELECT count(*) FROM paid_feature_uses u
      WHERE u.feature = feature_name
        AND u.used_at >= now() - interval '24 hours') >= site_limit THEN
    RETURN QUERY SELECT 'site'::text, NULL::bigint;
    RETURN;
  END IF;

  INSERT INTO paid_feature_uses (feature, user_id) VALUES (feature_name, person)
    RETURNING id INTO new_id;
  RETURN QUERY SELECT 'ok'::text, new_id;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_paid_use(text, uuid, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_paid_use(text, uuid, integer, integer) TO service_role;
