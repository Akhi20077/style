-- Taste embedding is derived ONLY from saved items and shop_click events.
-- Dwell, impression, carousel_swipe, hide, etc. no longer affect personalization.
-- Run in Supabase Dashboard → SQL Editor after 016_simple_feed.sql

CREATE OR REPLACE FUNCTION public.rebuild_user_taste_embedding(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_emb vector(512);
BEGIN
  IF p_user_id IS NULL THEN
    RETURN;
  END IF;

  -- Weighted average via row duplication (pgvector supports avg(), not vector * scalar).
  -- Saves weight 2, shop clicks weight 3 → 1.0 : 1.5 ratio.
  SELECT avg(pe.embedding)::vector(512)
  INTO new_emb
  FROM (
    SELECT si.product_id
    FROM public.saved_items si
    CROSS JOIN generate_series(1, 2) AS g(n)
    WHERE si.user_id = p_user_id
    UNION ALL
    SELECT DISTINCT e.product_id
    FROM public.user_events e
    CROSS JOIN generate_series(1, 3) AS g(n)
    WHERE e.user_id = p_user_id
      AND e.event_type = 'shop_click'
      AND e.created_at > now() - interval '180 days'
  ) s
  INNER JOIN public.product_embeddings pe ON pe.product_id = s.product_id
  WHERE pe.embedding IS NOT NULL;

  INSERT INTO public.user_taste_profiles (user_id, taste_embedding, updated_at)
  VALUES (p_user_id, new_emb, now())
  ON CONFLICT (user_id) DO UPDATE
  SET taste_embedding = EXCLUDED.taste_embedding,
      updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.update_user_taste_from_event(
  p_user_id UUID,
  p_product_id UUID,
  p_event_type TEXT,
  p_dwell_ms INTEGER DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_user_id IS NULL THEN
    RETURN;
  END IF;

  IF p_event_type NOT IN ('save', 'unsave', 'shop_click') THEN
    RETURN;
  END IF;

  PERFORM public.rebuild_user_taste_embedding(p_user_id);
END;
$$;

-- Recompute taste vectors from saves + shop clicks for all existing users.
DO $$
DECLARE
  uid UUID;
BEGIN
  FOR uid IN
    SELECT DISTINCT user_id
    FROM (
      SELECT user_id FROM public.saved_items
      UNION
      SELECT user_id
      FROM public.user_events
      WHERE event_type = 'shop_click' AND user_id IS NOT NULL
    ) signals
  LOOP
    PERFORM public.rebuild_user_taste_embedding(uid);
  END LOOP;
END;
$$;
