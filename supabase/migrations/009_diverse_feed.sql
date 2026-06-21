-- Diverse feed: cap brand affinity, boost exploration, interleave brands in results.
-- Run in Supabase Dashboard → SQL Editor after 008_expand_unseen_pool.sql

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
DECLARE
  event_weight REAL := 0;
  product_emb vector(512);
  current_emb vector(512);
  new_emb vector(512);
  brand_name TEXT;
  tag_list TEXT[];
  tag TEXT;
  brand_json JSONB;
  tag_json JSONB;
  product_price NUMERIC;
  price_lo NUMERIC;
  price_hi NUMERIC;
  prev_brand_weight REAL;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN;
  END IF;

  event_weight := CASE p_event_type
    WHEN 'shop_click' THEN 1.0
    WHEN 'save' THEN 0.6
    WHEN 'dwell' THEN CASE WHEN COALESCE(p_dwell_ms, 0) >= 3000 THEN 0.2 ELSE 0.05 END
    WHEN 'carousel_swipe' THEN 0.1
    WHEN 'unsave' THEN -0.3
    WHEN 'hide' THEN -0.5
    ELSE 0
  END;

  IF event_weight = 0 THEN
    RETURN;
  END IF;

  SELECT pe.embedding INTO product_emb
  FROM public.product_embeddings pe
  WHERE pe.product_id = p_product_id;

  SELECT b.name, p.tags, p.price
  INTO brand_name, tag_list, product_price
  FROM public.products p
  LEFT JOIN public.brands b ON b.id = p.brand_id
  WHERE p.id = p_product_id;

  INSERT INTO public.user_taste_profiles (user_id, event_count)
  VALUES (p_user_id, 1)
  ON CONFLICT (user_id) DO UPDATE
  SET event_count = public.user_taste_profiles.event_count + 1,
      updated_at = now();

  IF product_emb IS NOT NULL AND event_weight > 0 THEN
    SELECT taste_embedding INTO current_emb
    FROM public.user_taste_profiles
    WHERE user_id = p_user_id;

    IF current_emb IS NULL THEN
      new_emb := product_emb;
    ELSE
      new_emb := current_emb * 0.94 + product_emb * (0.06 * event_weight);
    END IF;

    UPDATE public.user_taste_profiles
    SET taste_embedding = new_emb,
        updated_at = now()
    WHERE user_id = p_user_id;
  END IF;

  IF brand_name IS NOT NULL AND event_weight > 0 THEN
    SELECT brand_weights INTO brand_json FROM public.user_taste_profiles WHERE user_id = p_user_id;
    brand_json := COALESCE(brand_json, '{}'::JSONB);
    prev_brand_weight := COALESCE((brand_json->>brand_name)::REAL, 0);
    brand_json := jsonb_set(
      brand_json,
      ARRAY[brand_name],
      to_jsonb(LEAST(prev_brand_weight * 0.90 + event_weight * 0.10, 2.5)),
      true
    );
    UPDATE public.user_taste_profiles SET brand_weights = brand_json, updated_at = now()
    WHERE user_id = p_user_id;
  END IF;

  IF tag_list IS NOT NULL AND event_weight > 0 THEN
    SELECT tag_weights INTO tag_json FROM public.user_taste_profiles WHERE user_id = p_user_id;
    tag_json := COALESCE(tag_json, '{}'::JSONB);
    FOREACH tag IN ARRAY tag_list
    LOOP
      tag_json := jsonb_set(
        tag_json,
        ARRAY[lower(tag)],
        to_jsonb(LEAST(COALESCE((tag_json->>lower(tag))::REAL, 0) * 0.92 + event_weight * 0.04, 2.0)),
        true
      );
    END LOOP;
    UPDATE public.user_taste_profiles SET tag_weights = tag_json, updated_at = now()
    WHERE user_id = p_user_id;
  END IF;

  IF product_price IS NOT NULL AND event_weight > 0 THEN
    SELECT price_min, price_max INTO price_lo, price_hi
    FROM public.user_taste_profiles WHERE user_id = p_user_id;

    UPDATE public.user_taste_profiles
    SET
      price_min = CASE
        WHEN price_lo IS NULL THEN product_price
        ELSE LEAST(price_lo, product_price)
      END,
      price_max = CASE
        WHEN price_hi IS NULL THEN product_price
        ELSE GREATEST(price_hi, product_price)
      END,
      updated_at = now()
    WHERE user_id = p_user_id;
  END IF;
END;
$$;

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
  candidate_limit INTEGER := 800;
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
    saved_brand_counts AS (
      SELECT p.brand_id, COUNT(*)::INTEGER AS save_count
      FROM public.saved_items si
      INNER JOIN public.products p ON p.id = si.product_id
      WHERE p_user_id IS NOT NULL AND si.user_id = p_user_id AND p.brand_id IS NOT NULL
      GROUP BY p.brand_id
    ),
    candidates AS (
      SELECT
        p.id AS pid,
        p.brand_id,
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
        c.brand_id,
        (
          c.visual_sim * 0.55
          + LEAST(COALESCE((
              SELECT (brand_json->>b.name)::REAL
              FROM public.brands b
              WHERE b.id = c.brand_id
            ), 0), 2.0) * 0.02
          + CASE WHEN COALESCE((
              SELECT (brand_json->>b.name)::REAL
              FROM public.brands b
              WHERE b.id = c.brand_id
            ), 0) < 0.4 THEN 0.14 ELSE 0 END
          - CASE WHEN EXISTS (
              SELECT 1 FROM saved_brand_counts sbc
              WHERE sbc.brand_id = c.brand_id AND sbc.save_count >= 3
            ) THEN 0.10 ELSE 0 END
          + COALESCE((
              SELECT SUM(LEAST(COALESCE((tag_json->>lower(t))::REAL, 0), 2.0))
              FROM public.products p,
                   unnest(COALESCE(p.tags, ARRAY[]::TEXT[])) AS t
              WHERE p.id = c.pid
            ), 0) * 0.025
          + COALESCE((
              SELECT SUM(LEAST(COALESCE((tag_json->>lower(t))::REAL, 0), 2.0))
              FROM unnest(COALESCE(personal_tags, ARRAY[]::TEXT[])) AS t
              WHERE EXISTS (
                SELECT 1
                FROM public.products p
                CROSS JOIN unnest(COALESCE(p.tags, ARRAY[]::TEXT[])) AS pt(tag)
                WHERE p.id = c.pid
                  AND lower(pt.tag) = lower(t)
              )
            ), 0) * 0.02
          + CASE
              WHEN price_lo IS NOT NULL AND price_hi IS NOT NULL THEN
                CASE WHEN EXISTS (
                  SELECT 1 FROM public.products p
                  WHERE p.id = c.pid
                    AND p.price BETWEEN price_lo * 0.7 AND price_hi * 1.3
                ) THEN 0.08 ELSE 0 END
              ELSE 0.04
            END
          + CASE WHEN EXISTS (
              SELECT 1 FROM public.products p
              WHERE p.id = c.pid
                AND p.created_at > now() - interval '14 days'
            ) THEN 0.06 ELSE 0.02 END
          + (random() * 0.30)
        )::REAL AS final_score
      FROM candidates c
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

    RETURN;
  END IF;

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
      p.brand_id,
      (
        COALESCE((
          SELECT SUM(LEAST(COALESCE((tag_json->>lower(t))::REAL, 0), 2.0))
          FROM unnest(COALESCE(personal_tags, ARRAY[]::TEXT[])) AS t
          WHERE EXISTS (
            SELECT 1
            FROM unnest(COALESCE(p.tags, ARRAY[]::TEXT[])) AS pt(tag)
            WHERE lower(pt.tag) = lower(t)
          )
        ), 0) * 0.08
        + CASE WHEN p.created_at > now() - interval '14 days' THEN 0.08 ELSE 0.02 END
        + (random() * 0.40)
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

-- Cap previously accumulated brand weights so existing users benefit immediately.
UPDATE public.user_taste_profiles utp
SET brand_weights = sub.capped,
    updated_at = now()
FROM (
  SELECT
    utp_inner.user_id,
    COALESCE(
      jsonb_object_agg(e.key, to_jsonb(LEAST((e.value #>> '{}')::REAL, 2.5))),
      '{}'::JSONB
    ) AS capped
  FROM public.user_taste_profiles utp_inner
  CROSS JOIN LATERAL jsonb_each(utp_inner.brand_weights) AS e(key, value)
  GROUP BY utp_inner.user_id
) sub
WHERE utp.user_id = sub.user_id;
