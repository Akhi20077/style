-- In-app notifications (follow events for now).

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'follow' CHECK (type = 'follow'),
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notifications_user_created_idx
  ON public.notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS notifications_user_unread_idx
  ON public.notifications (user_id)
  WHERE read_at IS NULL;

CREATE OR REPLACE FUNCTION public.notify_on_follow()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.follower_id = NEW.following_id THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.notifications (user_id, actor_id, type, created_at)
  VALUES (NEW.following_id, NEW.follower_id, 'follow', COALESCE(NEW.created_at, now()));

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS follows_create_notification ON public.follows;

CREATE TRIGGER follows_create_notification
AFTER INSERT ON public.follows
FOR EACH ROW
EXECUTE FUNCTION public.notify_on_follow();

INSERT INTO public.notifications (user_id, actor_id, type, created_at)
SELECT f.following_id, f.follower_id, 'follow', f.created_at
FROM public.follows f
WHERE f.follower_id <> f.following_id
  AND NOT EXISTS (
    SELECT 1
    FROM public.notifications n
    WHERE n.user_id = f.following_id
      AND n.actor_id = f.follower_id
      AND n.type = 'follow'
      AND n.created_at = f.created_at
  );

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own notifications" ON public.notifications;
CREATE POLICY "Users read own notifications"
  ON public.notifications
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own notifications" ON public.notifications;
CREATE POLICY "Users update own notifications"
  ON public.notifications
  FOR UPDATE
  USING (auth.uid() = user_id);
