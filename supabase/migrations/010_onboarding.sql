-- Track when a user finishes the initial save-5 onboarding flow
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_completed_at TIMESTAMPTZ;

COMMENT ON COLUMN public.profiles.onboarding_completed_at IS
  'Timestamp when the user completed the initial onboarding (save 5 items)';

-- Backfill existing users who already have enough saves
UPDATE public.profiles p
SET onboarding_completed_at = now()
WHERE p.onboarding_completed_at IS NULL
  AND (
    SELECT COUNT(*)::int
    FROM public.saved_items si
    WHERE si.user_id = p.id
  ) >= 5;
