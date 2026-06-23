-- Likes on fit posts

CREATE TABLE IF NOT EXISTS public.fit_post_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.fit_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS fit_post_likes_post_id_idx ON public.fit_post_likes (post_id);
CREATE INDEX IF NOT EXISTS fit_post_likes_user_id_idx ON public.fit_post_likes (user_id);

ALTER TABLE public.fit_post_likes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view post likes"
  ON public.fit_post_likes FOR SELECT
  USING (true);

CREATE POLICY "Users can like posts"
  ON public.fit_post_likes FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can unlike posts"
  ON public.fit_post_likes FOR DELETE
  USING (auth.uid() = user_id);
