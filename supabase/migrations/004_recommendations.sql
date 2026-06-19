-- Style app: recommendation system (events, embeddings, taste profiles, feed RPC)
-- Run in Supabase Dashboard → SQL Editor

CREATE EXTENSION IF NOT EXISTS vector;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.user_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'impression', 'save', 'unsave', 'shop_click',
      'dwell', 'hide', 'carousel_swipe'
    )
  ),
  dwell_ms INTEGER,
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS user_events_user_id_idx ON public.user_events (user_id);
CREATE INDEX IF NOT EXISTS user_events_product_id_idx ON public.user_events (product_id);
CREATE INDEX IF NOT EXISTS user_events_session_id_idx ON public.user_events (session_id);
CREATE INDEX IF NOT EXISTS user_events_event_type_idx ON public.user_events (event_type);
CREATE INDEX IF NOT EXISTS user_events_created_at_idx ON public.user_events (created_at DESC);
CREATE INDEX IF NOT EXISTS user_events_user_product_type_idx
  ON public.user_events (user_id, product_id, event_type, created_at DESC);

CREATE TABLE IF NOT EXISTS public.product_embeddings (
  product_id UUID PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
  embedding vector(512) NOT NULL,
  model_version TEXT NOT NULL DEFAULT 'fashion-clip-v1',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS product_embeddings_hnsw_idx
  ON public.product_embeddings USING hnsw (embedding vector_cosine_ops);

CREATE TABLE IF NOT EXISTS public.user_taste_profiles (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  taste_embedding vector(512),
  brand_weights JSONB NOT NULL DEFAULT '{}',
  tag_weights JSONB NOT NULL DEFAULT '{}',
  price_min NUMERIC,
  price_max NUMERIC,
  event_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_experiment_assignments (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  feed_bucket TEXT NOT NULL CHECK (feed_bucket IN ('control', 'personalized')),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

ALTER TABLE public.user_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_embeddings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_taste_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_experiment_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can insert own events" ON public.user_events;
CREATE POLICY "Users can insert own events"
  ON public.user_events FOR INSERT
  WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

DROP POLICY IF EXISTS "Users can read own events" ON public.user_events;
CREATE POLICY "Users can read own events"
  ON public.user_events FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Anyone can read product embeddings" ON public.product_embeddings;
CREATE POLICY "Anyone can read product embeddings"
  ON public.product_embeddings FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Service role manages embeddings" ON public.product_embeddings;
CREATE POLICY "Service role manages embeddings"
  ON public.product_embeddings FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Users can read own taste profile" ON public.user_taste_profiles;
CREATE POLICY "Users can read own taste profile"
  ON public.user_taste_profiles FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can read own experiment assignment" ON public.user_experiment_assignments;
CREATE POLICY "Users can read own experiment assignment"
  ON public.user_experiment_assignments FOR SELECT
  USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_feed_experiment_bucket(p_user_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  bucket TEXT;
BEGIN
  SELECT feed_bucket INTO bucket
  FROM public.user_experiment_assignments
  WHERE user_id = p_user_id;

  IF bucket IS NOT NULL THEN
    RETURN bucket;
  END IF;

  bucket := CASE WHEN (hashtext(p_user_id::text) % 2) = 0 THEN 'personalized' ELSE 'control' END;

  INSERT INTO public.user_experiment_assignments (user_id, feed_bucket)
  VALUES (p_user_id, bucket)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN bucket;
END;
$$;

CREATE OR REPLACE FUNCTION public.record_user_events(p_events JSONB)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  inserted_count INTEGER := 0;
  evt JSONB;
BEGIN
  FOR evt IN SELECT * FROM jsonb_array_elements(p_events)
  LOOP
    INSERT INTO public.user_events (
      user_id,
      product_id,
      session_id,
      event_type,
      dwell_ms,
      metadata
    ) VALUES (
      COALESCE((evt->>'user_id')::UUID, auth.uid()),
      (evt->>'product_id')::UUID,
      evt->>'session_id',
      evt->>'event_type',
      NULLIF(evt->>'dwell_ms', '')::INTEGER,
      COALESCE(evt->'metadata', '{}'::JSONB)
    );
    inserted_count := inserted_count + 1;
  END LOOP;

  RETURN inserted_count;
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

  IF product_emb IS NOT NULL THEN
    SELECT taste_embedding INTO current_emb
    FROM public.user_taste_profiles
    WHERE user_id = p_user_id;

    IF current_emb IS NULL OR event_weight < 0 THEN
      IF event_weight > 0 THEN
        new_emb := product_emb;
      END IF;
    ELSE
      new_emb := current_emb * 0.9 + product_emb * (0.1 * event_weight);
    END IF;

    IF new_emb IS NOT NULL THEN
      UPDATE public.user_taste_profiles
      SET taste_embedding = new_emb,
          updated_at = now()
      WHERE user_id = p_user_id;
    END IF;
  END IF;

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

CREATE OR REPLACE FUNCTION public.user_events_taste_trigger_fn()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.update_user_taste_from_event(
    NEW.user_id,
    NEW.product_id,
    NEW.event_type,
    NEW.dwell_ms
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS user_events_taste_trigger ON public.user_events;
CREATE TRIGGER user_events_taste_trigger
  AFTER INSERT ON public.user_events
  FOR EACH ROW
  WHEN (NEW.user_id IS NOT NULL)
  EXECUTE FUNCTION public.user_events_taste_trigger_fn();

-- ---------------------------------------------------------------------------
-- Personalized feed RPC
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_personalized_feed(
  p_user_id UUID DEFAULT NULL,
  p_session_id TEXT DEFAULT NULL,
  p_limit INTEGER DEFAULT 60,
  p_board_size INTEGER DEFAULT 8
)
RETURNS TABLE (
  product_id UUID,
  score REAL,
  feed_bucket TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  bucket TEXT;
  taste_emb vector(512);
  brand_json JSONB := '{}'::JSONB;
  tag_json JSONB := '{}'::JSONB;
  personal_tags TEXT[];
  price_lo NUMERIC;
  price_hi NUMERIC;
  user_events_count INTEGER := 0;
  exploration_rate REAL := 0.12;
BEGIN
  IF p_user_id IS NOT NULL THEN
    bucket := public.get_feed_experiment_bucket(p_user_id);

    SELECT
      utp.taste_embedding,
      utp.brand_weights,
      utp.tag_weights,
      utp.price_min,
      utp.price_max,
      utp.event_count
    INTO taste_emb, brand_json, tag_json, price_lo, price_hi, user_events_count
    FROM public.user_taste_profiles utp
    WHERE utp.user_id = p_user_id;

    SELECT p.personal_tags INTO personal_tags
    FROM public.profiles p
    WHERE p.id = p_user_id;
  ELSE
    bucket := 'personalized';
  END IF;

  IF user_events_count < 5 THEN
    exploration_rate := 0.20;
  END IF;

  IF bucket = 'control' THEN
    RETURN QUERY
    SELECT p.id, random()::REAL AS score, bucket
    FROM public.products p
    WHERE p.is_active = true
      AND p.image_url IS NOT NULL
    ORDER BY random()
    LIMIT p_limit;
    RETURN;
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
  saved_products AS (
    SELECT si.product_id
    FROM public.saved_items si
    WHERE si.user_id = p_user_id
  ),
  scored AS (
    SELECT
      p.id AS pid,
      (
        CASE WHEN taste_emb IS NOT NULL AND pe.embedding IS NOT NULL
          THEN (1 - (pe.embedding <=> taste_emb)) * 0.40
          ELSE 0
        END
        + COALESCE((
            SELECT SUM(COALESCE((brand_json->>b.name)::REAL, 0))
            FROM public.brands b WHERE b.id = p.brand_id
          ), 0) * 0.05
        + COALESCE((
            SELECT SUM(COALESCE((tag_json->>lower(t))::REAL, 0))
            FROM unnest(COALESCE(p.tags, ARRAY[]::TEXT[])) AS t
          ), 0) * 0.03
        + COALESCE((
            SELECT SUM(COALESCE((tag_json->>lower(t))::REAL, 0))
            FROM unnest(COALESCE(personal_tags, ARRAY[]::TEXT[])) AS t
          ), 0) * 0.05
        + COALESCE(gc.ctr, 0) * 0.20
        + CASE
            WHEN price_lo IS NOT NULL AND price_hi IS NOT NULL
              AND p.price BETWEEN price_lo * 0.7 AND price_hi * 1.3
            THEN 0.10
            WHEN price_lo IS NULL THEN 0.05
            ELSE 0
          END
        + CASE WHEN p.created_at > now() - interval '14 days' THEN 0.10 ELSE 0.03 END
        + CASE WHEN sp.product_id IS NOT NULL THEN 0.15 ELSE 0 END
        - CASE WHEN ss.product_id IS NOT NULL THEN 0.15 ELSE 0 END
        + (random() * exploration_rate)
      )::REAL AS final_score
    FROM public.products p
    LEFT JOIN public.product_embeddings pe ON pe.product_id = p.id
    LEFT JOIN global_ctr gc ON gc.product_id = p.id
    LEFT JOIN session_seen ss ON ss.product_id = p.id
    LEFT JOIN saved_products sp ON sp.product_id = p.id
    WHERE p.is_active = true
      AND p.image_url IS NOT NULL
  )
  SELECT s.pid, s.final_score, bucket
  FROM scored s
  ORDER BY s.final_score DESC, random()
  LIMIT p_limit;
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_user_events(JSONB) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.get_personalized_feed(UUID, TEXT, INTEGER, INTEGER) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.get_feed_experiment_bucket(UUID) TO authenticated, anon;
