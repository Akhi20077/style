-- Simplify feed: remove A/B testing and CLIP/embedding scoring from active path.
-- Run in Supabase Dashboard → SQL Editor after 004_recommendations.sql

DROP FUNCTION IF EXISTS public.get_personalized_feed(UUID, TEXT, INTEGER, INTEGER);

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
  brand_name TEXT;
  tag_list TEXT[];
  tag TEXT;
  brand_json JSONB;
  tag_json JSONB;
  product_price NUMERIC;
  price_lo NUMERIC;
  price_hi NUMERIC;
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

  IF brand_name IS NOT NULL AND event_weight > 0 THEN
    SELECT brand_weights INTO brand_json FROM public.user_taste_profiles WHERE user_id = p_user_id;
    brand_json := COALESCE(brand_json, '{}'::JSONB);
    brand_json := jsonb_set(
      brand_json,
      ARRAY[brand_name],
      to_jsonb(COALESCE((brand_json->>brand_name)::REAL, 0) + event_weight),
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
        to_jsonb(COALESCE((tag_json->>lower(tag))::REAL, 0) + event_weight * 0.5),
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
  brand_json JSONB := '{}'::JSONB;
  tag_json JSONB := '{}'::JSONB;
  personal_tags TEXT[];
  price_lo NUMERIC;
  price_hi NUMERIC;
  user_events_count INTEGER := 0;
  exploration_rate REAL := 0.15;
BEGIN
  IF p_user_id IS NOT NULL THEN
    SELECT
      utp.brand_weights,
      utp.tag_weights,
      utp.price_min,
      utp.price_max,
      utp.event_count
    INTO brand_json, tag_json, price_lo, price_hi, user_events_count
    FROM public.user_taste_profiles utp
    WHERE utp.user_id = p_user_id;

    SELECT p.personal_tags INTO personal_tags
    FROM public.profiles p
    WHERE p.id = p_user_id;
  END IF;

  IF user_events_count < 5 THEN
    exploration_rate := 0.25;
  END IF;

  RETURN QUERY
  WITH global_ctr AS (
    SELECT
      e.product_id,
      COUNT(*) FILTER (WHERE e.event_type = 'shop_click')::REAL
        / GREATEST(COUNT(*) FILTER (WHERE e.event_type = 'impression'), 1)::REAL AS ctr
    FROM public.user_events e
    GROUP BY e.product_id
  ),
  session_seen AS (
    SELECT DISTINCT e.product_id
    FROM public.user_events e
    WHERE e.session_id = p_session_id
      AND e.event_type = 'impression'
      AND e.created_at > now() - interval '30 minutes'
  ),
  scored AS (
    SELECT
      p.id AS pid,
      (
        COALESCE((
          SELECT SUM(COALESCE((brand_json->>b.name)::REAL, 0))
          FROM public.brands b WHERE b.id = p.brand_id
        ), 0) * 0.08
        + COALESCE((
          SELECT SUM(COALESCE((tag_json->>lower(t))::REAL, 0))
          FROM unnest(COALESCE(p.tags, ARRAY[]::TEXT[])) AS t
        ), 0) * 0.05
        + COALESCE((
          SELECT SUM(COALESCE((tag_json->>lower(t))::REAL, 0))
          FROM unnest(COALESCE(personal_tags, ARRAY[]::TEXT[])) AS t
        ), 0) * 0.06
        + COALESCE(gc.ctr, 0) * 0.15
        + CASE
            WHEN price_lo IS NOT NULL AND price_hi IS NOT NULL
              AND p.price BETWEEN price_lo * 0.7 AND price_hi * 1.3
            THEN 0.08
            WHEN price_lo IS NULL THEN 0.04
            ELSE 0
          END
        + CASE WHEN p.created_at > now() - interval '14 days' THEN 0.08 ELSE 0.02 END
        - CASE WHEN ss.product_id IS NOT NULL THEN 0.10 ELSE 0 END
        + (random() * exploration_rate)
      )::REAL AS final_score
    FROM public.products p
    LEFT JOIN global_ctr gc ON gc.product_id = p.id
    LEFT JOIN session_seen ss ON ss.product_id = p.id
    WHERE p.is_active = true
      AND p.image_url IS NOT NULL
  )
  SELECT s.pid, s.final_score
  FROM scored s
  ORDER BY s.final_score DESC, random()
  LIMIT p_limit;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_personalized_feed(UUID, TEXT, INTEGER, INTEGER) TO authenticated, anon;

DROP TABLE IF EXISTS public.user_experiment_assignments;
