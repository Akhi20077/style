-- 005: let a signed-in user delete their own account (required by the App Store).
--
-- Deleting the auth.users row cascades to profiles, saved_items, collections
-- (and their items) and user_taste_profiles. user_events keeps its rows with
-- user_id set to NULL, so brand reports still count past views and clicks
-- without being tied to a person.
--
-- Avatar files are removed by the app (Storage API) before this is called,
-- because Supabase blocks deleting from storage.objects in SQL.

BEGIN;

CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  uid UUID := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Not signed in';
  END IF;

  DELETE FROM auth.users WHERE id = uid;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;

COMMIT;
