-- When an account is deleted, delete its activity log and survey answers too.
-- These tables stored the person's id without linking it to auth.users, so
-- their rows stayed behind. Profiles, plans and Your Life answers already go.

-- The links can't be added while rows point to accounts that are already gone.
DELETE FROM public.user_events t
  WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = t.user_id);
DELETE FROM public.app_usage_survey_responses t
  WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = t.user_id);
DELETE FROM public.survey_responses t
  WHERE NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = t.user_id);

ALTER TABLE public.user_events
  ADD CONSTRAINT user_events_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.app_usage_survey_responses
  ADD CONSTRAINT app_usage_survey_responses_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.survey_responses
  ADD CONSTRAINT survey_responses_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
