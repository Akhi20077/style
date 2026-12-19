-- Style: remove the social features (outfit posts, likes, follows, notifications)
-- and leftovers from older feed experiments.
--
-- Only needed on a database that ran the old 001-027 migrations; on a fresh
-- project it does nothing. Run it after 001_schema.sql.
--
-- WARNING: permanently deletes all posts, likes, follows and notifications.
-- Take a backup first (Dashboard -> Database -> Backups).
--
-- One manual step SQL can't do: Supabase blocks deleting storage files from SQL,
-- so empty and delete the "fit-posts" bucket in Dashboard -> Storage.

BEGIN;

-- Outfit posts and likes
DROP TABLE IF EXISTS public.fit_post_likes;
DROP TABLE IF EXISTS public.fit_post_tags;
DROP TABLE IF EXISTS public.fit_posts;

DROP POLICY IF EXISTS "Anyone can view fit post images" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload own fit post images" ON storage.objects;
DROP POLICY IF EXISTS "Users can update own fit post images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own fit post images" ON storage.objects;

-- Follows and notifications (dropping follows also drops its notify trigger)
DROP TABLE IF EXISTS public.notifications;
DROP TABLE IF EXISTS public.follows;
DROP FUNCTION IF EXISTS public.notify_on_follow();

-- Profiles, saves and collections were readable by everyone so other users
-- could browse them. 001_schema.sql adds owner-only policies; drop the open ones.
DROP POLICY IF EXISTS "Profiles are publicly readable" ON public.profiles;
DROP POLICY IF EXISTS "Anyone can view collections" ON public.collections;
DROP POLICY IF EXISTS "Anyone can view collection items" ON public.collection_items;

-- Indexes that only served user search
DROP INDEX IF EXISTS public.profiles_username_idx;
DROP INDEX IF EXISTS public.profiles_display_name_idx;

-- Leftovers from older feed versions
DROP TABLE IF EXISTS public.user_experiment_assignments;
DROP FUNCTION IF EXISTS public.get_feed_experiment_bucket(UUID);
DROP FUNCTION IF EXISTS public.search_products_text(TEXT, INTEGER);

ALTER TABLE public.user_taste_profiles
  DROP COLUMN IF EXISTS brand_weights,
  DROP COLUMN IF EXISTS tag_weights,
  DROP COLUMN IF EXISTS price_min,
  DROP COLUMN IF EXISTS price_max,
  DROP COLUMN IF EXISTS event_count;

COMMIT;
