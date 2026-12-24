-- claim_paid_use clears who made a use after 24 hours (since
-- 20261220120000_keep_paid_use_history.sql), but the server could only read,
-- add and delete rows here, not change them. Every check failed, so no
-- building story or plan could be written. Allow changing that one column.

GRANT UPDATE (user_id) ON public.paid_feature_uses TO service_role;
