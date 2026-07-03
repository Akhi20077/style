-- Simple feed: 70% taste, 30% explore. Never resurface seen items.
-- Run in Supabase Dashboard → SQL Editor after 015_taste_heavy_feed.sql

DROP FUNCTION IF EXISTS public.get_personalized_feed(UUID, TEXT, INTEGER, INTEGER);

CREATE OR REPLACE FUNCTION public.get_personalized_feed(
  p_user_id UUID DEFAULT NULL,
  p_session_id TEXT DEFAULT NULL,
  p_limit INTEGER DEFAULT 60,
  p_board_size INTEGER DEFAULT 8
)
RETURNS TABLE (
  product_id UUID,
  score REAL
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  taste_emb vector(512);
  pool_limit INTEGER := GREATEST(p_limit * 2, 80);
BEGIN
  IF p_user_id IS NOT NULL THEN
    SELECT utp.taste_embedding
    INTO taste_emb
    FROM public.user_taste_profiles utp
    WHERE utp.user_id = p_user_id;
  END IF;

  RETURN QUERY
  WITH
  user_seen AS (
    SELECT DISTINCT e.product_id
    FROM public.user_events e
    WHERE e.event_type IN ('impression', 'dwell', 'shop_click', 'carousel_swipe', 'save')
      AND (
        (p_user_id IS NOT NULL AND e.user_id = p_user_id AND e.created_at > now() - interval '90 days')
        OR (p_session_id IS NOT NULL AND e.session_id = p_session_id)
      )
  ),
  user_hidden AS (
    SELECT DISTINCT e.product_id
    FROM public.user_events e
    WHERE e.event_type = 'hide'
      AND p_user_id IS NOT NULL
      AND e.user_id = p_user_id
      AND e.created_at > now() - interval '30 days'
  ),
  eligible AS (
    SELECT p.id AS pid
    FROM public.products p
    WHERE p.is_active = true
      AND p.image_url IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM user_hidden uh WHERE uh.product_id = p.id)
      AND NOT EXISTS (SELECT 1 FROM user_seen us WHERE us.product_id = p.id)
      AND (
        p_user_id IS NULL
        OR NOT EXISTS (
          SELECT 1 FROM public.saved_items si
          WHERE si.user_id = p_user_id AND si.product_id = p.id
        )
      )
  ),
  taste_bucket AS (
    SELECT
      e.pid,
      CASE
        WHEN taste_emb IS NOT NULL THEN (1 - (pe.embedding <=> taste_emb))::REAL
        ELSE random()::REAL
      END AS bucket_score,
      'taste'::TEXT AS bucket
    FROM eligible e
    INNER JOIN public.product_embeddings pe ON pe.product_id = e.pid
    ORDER BY
      CASE WHEN taste_emb IS NOT NULL THEN pe.embedding <=> taste_emb ELSE random() END
    LIMIT GREATEST((pool_limit * 0.70)::INTEGER, 1)
  ),
  explore_bucket AS (
    SELECT
      e.pid,
      random()::REAL AS bucket_score,
      'explore'::TEXT AS bucket
    FROM eligible e
    WHERE NOT EXISTS (SELECT 1 FROM taste_bucket tb WHERE tb.pid = e.pid)
    ORDER BY random()
    LIMIT GREATEST((pool_limit * 0.30)::INTEGER, 1)
  ),
  merged AS (
    SELECT * FROM taste_bucket
    UNION ALL
    SELECT * FROM explore_bucket
  )
  SELECT
    m.pid,
    (
      m.bucket_score
      + CASE WHEN m.bucket = 'explore' THEN 0.05 ELSE 0.10 END
    )::REAL AS final_score
  FROM merged m
  ORDER BY final_score DESC, random()
  LIMIT p_limit;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_personalized_feed(UUID, TEXT, INTEGER, INTEGER) TO authenticated, anon;
