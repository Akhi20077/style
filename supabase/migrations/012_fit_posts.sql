-- Fit posts: users share outfit photos with tagged catalog or custom items

CREATE TABLE IF NOT EXISTS public.fit_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  caption TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS fit_posts_user_id_idx ON public.fit_posts (user_id);
CREATE INDEX IF NOT EXISTS fit_posts_created_at_idx ON public.fit_posts (created_at DESC);

CREATE TABLE IF NOT EXISTS public.fit_post_tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.fit_posts(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  custom_label TEXT,
  custom_image_url TEXT,
  custom_source_url TEXT,
  position_x REAL CHECK (position_x IS NULL OR (position_x >= 0 AND position_x <= 1)),
  position_y REAL CHECK (position_y IS NULL OR (position_y >= 0 AND position_y <= 1)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fit_post_tags_catalog_or_custom CHECK (
    product_id IS NOT NULL
    OR (
      custom_label IS NOT NULL
      AND char_length(trim(custom_label)) > 0
      AND custom_image_url IS NOT NULL
      AND char_length(trim(custom_image_url)) > 0
      AND custom_source_url IS NOT NULL
      AND char_length(trim(custom_source_url)) > 0
    )
  )
);

CREATE INDEX IF NOT EXISTS fit_post_tags_post_id_idx ON public.fit_post_tags (post_id);
CREATE INDEX IF NOT EXISTS fit_post_tags_product_id_idx ON public.fit_post_tags (product_id);

ALTER TABLE public.fit_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fit_post_tags ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view fit posts"
  ON public.fit_posts FOR SELECT
  USING (true);

CREATE POLICY "Users can insert own fit posts"
  ON public.fit_posts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own fit posts"
  ON public.fit_posts FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own fit posts"
  ON public.fit_posts FOR DELETE
  USING (auth.uid() = user_id);

CREATE POLICY "Anyone can view fit post tags"
  ON public.fit_post_tags FOR SELECT
  USING (true);

CREATE POLICY "Users can insert tags on own posts"
  ON public.fit_post_tags FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.fit_posts fp
      WHERE fp.id = post_id AND fp.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete tags on own posts"
  ON public.fit_post_tags FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.fit_posts fp
      WHERE fp.id = post_id AND fp.user_id = auth.uid()
    )
  );

-- Storage bucket for fit photos and custom tag images
INSERT INTO storage.buckets (id, name, public)
VALUES ('fit-posts', 'fit-posts', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Anyone can view fit post images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'fit-posts');

CREATE POLICY "Users can upload own fit post images"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'fit-posts'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can update own fit post images"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'fit-posts'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can delete own fit post images"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'fit-posts'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
