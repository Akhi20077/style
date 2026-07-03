-- Taste-heavy feed: 80% taste similarity, 20% explore, no tag/fresh buckets.
-- Run in Supabase Dashboard → SQL Editor after 014_rails_feed.sql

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
  brand_json JSONB := '{}'::JSONB;
  price_lo NUMERIC;
  price_hi NUMERIC;
  pool_limit INTEGER := GREATEST(p_limit * 3, 120);
  per_brand_cap INTEGER := 4;
BEGIN
  IF p_user_id IS NOT NULL THEN
    SELECT
      utp.taste_embedding,
      utp.brand_weights,
      utp.price_min,
      utp.price_max
    INTO taste_emb, brand_json, price_lo, price_hi
    FROM public.user_taste_profiles utp
    WHERE utp.user_id = p_user_id;
  END IF;

  RETURN QUERY
  WITH
  user_seen AS (
    SELECT DISTINCT e.product_id
    FROM public.user_events e
    WHERE e.event_type IN ('impression', 'dwell', 'shop_click', 'carousel_swipe')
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
  session_brand_load AS (
    SELECT p.brand_id, COUNT(*)::INTEGER AS impression_count
    FROM public.user_events e
    INNER JOIN public.products p ON p.id = e.product_id
    WHERE e.event_type = 'impression'
      AND p_session_id IS NOT NULL
      AND e.session_id = p_session_id
      AND e.created_at > now() - interval '2 hours'
      AND p.brand_id IS NOT NULL
    GROUP BY p.brand_id
  ),
  eligible AS (
    SELECT p.id AS pid, p.brand_id, p.price, p.created_at
    FROM public.products p
    WHERE p.is_active = true
      AND p.image_url IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM user_hidden uh WHERE uh.product_id = p.id)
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
      e.brand_id,
      (1 - (pe.embedding <=> taste_emb))::REAL AS bucket_score,
      'taste'::TEXT AS bucket
    FROM eligible e
    INNER JOIN public.product_embeddings pe ON pe.product_id = e.pid
    WHERE taste_emb IS NOT NULL
    ORDER BY pe.embedding <=> taste_emb
    LIMIT (pool_limit * 0.80)::INTEGER
  ),
  explore_bucket AS (
    SELECT
      e.pid,
      e.brand_id,
      random()::REAL AS bucket_score,
      'explore'::TEXT AS bucket
    FROM eligible e
    WHERE NOT EXISTS (SELECT 1 FROM user_seen us WHERE us.product_id = e.pid)
    ORDER BY random()
    LIMIT (pool_limit * 0.20)::INTEGER
  ),
  cold_taste_bucket AS (
    SELECT
      e.pid,
      e.brand_id,
      random()::REAL AS bucket_score,
      'cold'::TEXT AS bucket
    FROM eligible e
    INNER JOIN public.product_embeddings pe ON pe.product_id = e.pid
    WHERE taste_emb IS NULL
    ORDER BY random()
    LIMIT (pool_limit * 0.80)::INTEGER
  ),
  merged AS (
    SELECT * FROM taste_bucket
    UNION ALL
    SELECT * FROM explore_bucket
    UNION ALL
    SELECT * FROM cold_taste_bucket
  ),
  deduped AS (
    SELECT DISTINCT ON (m.pid)
      m.pid,
      m.brand_id,
      m.bucket_score,
      m.bucket
    FROM merged m
    ORDER BY m.pid, m.bucket_score DESC
  ),
  brand_capped AS (
    SELECT
      d.pid,
      d.brand_id,
      d.bucket_score,
      d.bucket,
      ROW_NUMBER() OVER (
        PARTITION BY d.brand_id
        ORDER BY d.bucket_score DESC, random()
      ) AS brand_row
    FROM deduped d
  ),
  scored AS (
    SELECT
      bc.pid,
      bc.brand_id,
      (
        bc.bucket_score * 0.80
        + CASE bc.bucket
            WHEN 'explore' THEN 0.14
            WHEN 'taste' THEN 0.10
            WHEN 'cold' THEN 0.08
            ELSE 0
          END
        + LEAST(COALESCE((
            SELECT (brand_json->>b.name)::REAL
            FROM public.brands b
            WHERE b.id = bc.brand_id
          ), 0), 1.5) * 0.04
        + CASE
            WHEN price_lo IS NOT NULL AND price_hi IS NOT NULL AND EXISTS (
              SELECT 1 FROM eligible e
              WHERE e.pid = bc.pid
                AND e.price BETWEEN price_lo * 0.7 AND price_hi * 1.3
            ) THEN 0.06
            ELSE 0.02
          END
        - COALESCE((
            SELECT LEAST(sbl.impression_count, 6)::REAL * 0.04
            FROM session_brand_load sbl
            WHERE sbl.brand_id = bc.brand_id
          ), 0)
        - CASE WHEN EXISTS (
            SELECT 1 FROM user_seen us WHERE us.product_id = bc.pid
          ) THEN 0.12 ELSE 0 END
        + (random() * 0.10)
      )::REAL AS final_score
    FROM brand_capped bc
    WHERE bc.brand_row <= per_brand_cap
  ),
  ranked AS (
    SELECT
      s.pid,
      s.final_score,
      ROW_NUMBER() OVER (
        PARTITION BY s.brand_id
        ORDER BY s.final_score DESC, random()
      ) AS brand_rank
    FROM scored s
  )
  SELECT r.pid, r.final_score
  FROM ranked r
  ORDER BY r.brand_rank, r.final_score DESC, random()
  LIMIT p_limit;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_personalized_feed(UUID, TEXT, INTEGER, INTEGER) TO authenticated, anon;
