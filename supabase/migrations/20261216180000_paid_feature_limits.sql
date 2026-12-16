-- Daily limits on the features that cost money per use. Uses were counted from
-- user_events and saved plans, which people can change: deleting a plan gave a
-- use back, and anyone could add fake events to use up the whole site's limit.
-- This table is server-only, so the count can't be changed from a browser.

CREATE TABLE IF NOT EXISTS public.paid_feature_uses (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  feature text NOT NULL,
  -- Cleared when the account is deleted, so the use still counts for the site.
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  used_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS paid_feature_uses_feature_used_at_idx
  ON public.paid_feature_uses (feature, used_at);
CREATE INDEX IF NOT EXISTS paid_feature_uses_user_id_idx
  ON public.paid_feature_uses (user_id);

ALTER TABLE public.paid_feature_uses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.paid_feature_uses FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.paid_feature_uses TO service_role;

-- Checks both limits for the last 24 hours and records one use if there's room.
-- result is 'ok', 'person' (their limit is reached) or 'site' (everyone's is).
-- use_id lets the server give a use back when the AI service was down.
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

  -- Nothing older than a day is needed, so don't keep it.
  DELETE FROM paid_feature_uses u
    WHERE u.feature = feature_name AND u.used_at < now() - interval '24 hours';

  IF (SELECT count(*) FROM paid_feature_uses u
      WHERE u.feature = feature_name AND u.user_id = person) >= person_limit THEN
    RETURN QUERY SELECT 'person'::text, NULL::bigint;
    RETURN;
  END IF;
  IF (SELECT count(*) FROM paid_feature_uses u WHERE u.feature = feature_name) >= site_limit THEN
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
