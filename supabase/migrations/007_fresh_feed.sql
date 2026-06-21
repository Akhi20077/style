-- Fresh feed: hard-exclude products the user has already seen; boost exploration.
-- Run in Supabase Dashboard → SQL Editor after 006_vector_feed.sql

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
  tag_json JSONB := '{}'::JSONB;
  personal_tags TEXT[];
  price_lo NUMERIC;
  price_hi NUMERIC;
  candidate_limit INTEGER := 200;
BEGIN
  IF p_user_id IS NOT NULL THEN
    SELECT
      utp.taste_embedding,
      utp.brand_weights,
      utp.tag_weights,
      utp.price_min,
      utp.price_max
    INTO taste_emb, brand_json, tag_json, price_lo, price_hi
    FROM public.user_taste_profiles utp
    WHERE utp.user_id = p_user_id;

    SELECT p.personal_tags INTO personal_tags
    FROM public.profiles p
    WHERE p.id = p_user_id;
  END IF;

  IF taste_emb IS NOT NULL THEN
    RETURN QUERY
    WITH user_seen AS (
      SELECT DISTINCT e.product_id
      FROM public.user_events e
      WHERE e.event_type IN ('impression', 'dwell', 'shop_click', 'carousel_swipe')
        AND (
          (p_user_id IS NOT NULL AND e.user_id = p_user_id AND e.created_at > now() - interval '90 days')
          OR (p_session_id IS NOT NULL AND e.session_id = p_session_id)
        )
    ),
    candidates AS (
      SELECT
        p.id AS pid,
        (1 - (pe.embedding <=> taste_emb))::REAL AS visual_sim
      FROM public.products p
      INNER JOIN public.product_embeddings pe ON pe.product_id = p.id
      WHERE p.is_active = true
        AND p.image_url IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM user_seen us WHERE us.product_id = p.id)
        AND (
          p_user_id IS NULL
          OR NOT EXISTS (
            SELECT 1 FROM public.saved_items si
            WHERE si.user_id = p_user_id AND si.product_id = p.id
          )
        )
      ORDER BY pe.embedding <=> taste_emb
      LIMIT candidate_limit
    ),
    scored AS (
      SELECT
        c.pid,
        (
          c.visual_sim * 0.50
          + COALESCE((
              SELECT SUM(COALESCE((brand_json->>b.name)::REAL, 0))
              FROM public.brands b
              INNER JOIN public.products p ON p.id = c.pid AND b.id = p.brand_id
            ), 0) * 0.08
          + COALESCE((
              SELECT SUM(COALESCE((tag_json->>lower(t))::REAL, 0))
              FROM public.products p,
                   unnest(COALESCE(p.tags, ARRAY[]::TEXT[])) AS t
              WHERE p.id = c.pid
            ), 0) * 0.04
          + COALESCE((
              SELECT SUM(COALESCE((tag_json->>lower(t))::REAL, 0))
              FROM unnest(COALESCE(personal_tags, ARRAY[]::TEXT[])) AS t
              WHERE EXISTS (
                SELECT 1
                FROM public.products p
                CROSS JOIN unnest(COALESCE(p.tags, ARRAY[]::TEXT[])) AS pt(tag)
                WHERE p.id = c.pid
                  AND lower(pt.tag) = lower(t)
              )
            ), 0) * 0.03
          + CASE
              WHEN price_lo IS NOT NULL AND price_hi IS NOT NULL THEN
                CASE WHEN EXISTS (
                  SELECT 1 FROM public.products p
                  WHERE p.id = c.pid
                    AND p.price BETWEEN price_lo * 0.7 AND price_hi * 1.3
                ) THEN 0.10 ELSE 0 END
              ELSE 0.05
            END
          + CASE WHEN EXISTS (
              SELECT 1 FROM public.products p
              WHERE p.id = c.pid
                AND p.created_at > now() - interval '14 days'
            ) THEN 0.08 ELSE 0.02 END
          + (random() * 0.25)
        )::REAL AS final_score
      FROM candidates c
    )
    SELECT s.pid, s.final_score
    FROM scored s
    ORDER BY s.final_score DESC, random()
    LIMIT p_limit;

    RETURN;
  END IF;

  -- Cold start: exclude seen products, still exclude saved items
  RETURN QUERY
  WITH user_seen AS (
    SELECT DISTINCT e.product_id
    FROM public.user_events e
    WHERE e.event_type IN ('impression', 'dwell', 'shop_click', 'carousel_swipe')
      AND (
        (p_user_id IS NOT NULL AND e.user_id = p_user_id AND e.created_at > now() - interval '90 days')
        OR (p_session_id IS NOT NULL AND e.session_id = p_session_id)
      )
  ),
  scored AS (
    SELECT
      p.id AS pid,
      (
        COALESCE((
          SELECT SUM(COALESCE((tag_json->>lower(t))::REAL, 0))
          FROM unnest(COALESCE(personal_tags, ARRAY[]::TEXT[])) AS t
          WHERE EXISTS (
            SELECT 1
            FROM unnest(COALESCE(p.tags, ARRAY[]::TEXT[])) AS pt(tag)
            WHERE lower(pt.tag) = lower(t)
          )
        ), 0) * 0.10
        + CASE WHEN p.created_at > now() - interval '14 days' THEN 0.10 ELSE 0.02 END
        + (random() * 0.35)
      )::REAL AS final_score
    FROM public.products p
    WHERE p.is_active = true
      AND p.image_url IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM user_seen us WHERE us.product_id = p.id)
      AND (
        p_user_id IS NULL
        OR NOT EXISTS (
          SELECT 1 FROM public.saved_items si
          WHERE si.user_id = p_user_id AND si.product_id = p.id
        )
      )
  )
  SELECT s.pid, s.final_score
  FROM scored s
  ORDER BY s.final_score DESC, random()
  LIMIT p_limit;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_personalized_feed(UUID, TEXT, INTEGER, INTEGER) TO authenticated, anon;
