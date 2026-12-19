-- Style: baseline schema.
--
-- Replaces the old 001-027 migrations (still in git history). Running it on a
-- fresh project sets up everything the app uses. It is also safe to run on the
-- existing project: every statement is idempotent. Run 002 afterwards there.
--
-- Not created here: public.products and public.brands. They hold the catalog
-- and are created and filled by the catalog pipeline, so they must exist first.

BEGIN;

CREATE EXTENSION IF NOT EXISTS vector;

-- ===========================================================================
-- Catalog read access
-- ===========================================================================

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can read active products" ON public.products;
CREATE POLICY "Anyone can read active products"
  ON public.products FOR SELECT
  USING (is_active = true);

ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can read brands" ON public.brands;
CREATE POLICY "Anyone can read brands"
  ON public.brands FOR SELECT
  USING (true);

-- ===========================================================================
-- Profiles (one row per user, private to that user)
-- ===========================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE,
  display_name TEXT,
  bio TEXT,
  avatar_url TEXT,
  personal_tags TEXT[] NOT NULL DEFAULT '{}',
  onboarding_completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON COLUMN public.profiles.onboarding_completed_at IS
  'When the user finished onboarding (saved their first 5 items)';

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
RETURNS TRIGGER AS $$
DECLARE
  base_username TEXT;
  final_username TEXT;
BEGIN
  base_username := LOWER(REGEXP_REPLACE(SPLIT_PART(COALESCE(NEW.email, 'user'), '@', 1), '[^a-zA-Z0-9_]', '', 'g'));
  IF base_username = '' THEN
    base_username := 'user';
  END IF;

  final_username := base_username || '_' || SUBSTRING(REPLACE(NEW.id::text, '-', ''), 1, 6);

  INSERT INTO public.profiles (id, username, display_name, avatar_url)
  VALUES (
    NEW.id,
    final_username,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', base_username),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created_profile ON auth.users;
CREATE TRIGGER on_auth_user_created_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_profile();

-- Avatar images: public to read, each user writes only their own folder.
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Avatar images are publicly accessible" ON storage.objects;
CREATE POLICY "Avatar images are publicly accessible"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Users can upload own avatar" ON storage.objects;
CREATE POLICY "Users can upload own avatar"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "Users can update own avatar" ON storage.objects;
CREATE POLICY "Users can update own avatar"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

DROP POLICY IF EXISTS "Users can delete own avatar" ON storage.objects;
CREATE POLICY "Users can delete own avatar"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

-- ===========================================================================
-- Saved items and collections (private to their owner)
-- ===========================================================================

CREATE TABLE IF NOT EXISTS public.saved_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);

CREATE INDEX IF NOT EXISTS saved_items_user_id_idx ON public.saved_items (user_id);
CREATE INDEX IF NOT EXISTS saved_items_product_id_idx ON public.saved_items (product_id);

ALTER TABLE public.saved_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own saved items" ON public.saved_items;
CREATE POLICY "Users can view own saved items"
  ON public.saved_items FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own saved items" ON public.saved_items;
CREATE POLICY "Users can insert own saved items"
  ON public.saved_items FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own saved items" ON public.saved_items;
CREATE POLICY "Users can delete own saved items"
  ON public.saved_items FOR DELETE
  USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS collections_user_id_idx ON public.collections (user_id);
CREATE INDEX IF NOT EXISTS collections_updated_at_idx ON public.collections (updated_at DESC);

CREATE TABLE IF NOT EXISTS public.collection_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id UUID NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (collection_id, product_id)
);

CREATE INDEX IF NOT EXISTS collection_items_collection_id_idx ON public.collection_items (collection_id);
CREATE INDEX IF NOT EXISTS collection_items_product_id_idx ON public.collection_items (product_id);

ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own collections" ON public.collections;
CREATE POLICY "Users can view own collections"
  ON public.collections FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own collections" ON public.collections;
CREATE POLICY "Users can insert own collections"
  ON public.collections FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own collections" ON public.collections;
CREATE POLICY "Users can update own collections"
  ON public.collections FOR UPDATE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own collections" ON public.collections;
CREATE POLICY "Users can delete own collections"
  ON public.collections FOR DELETE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view own collection items" ON public.collection_items;
CREATE POLICY "Users can view own collection items"
  ON public.collection_items FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.collections c
    WHERE c.id = collection_id AND c.user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Users can insert into own collections" ON public.collection_items;
CREATE POLICY "Users can insert into own collections"
  ON public.collection_items FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.collections c
    WHERE c.id = collection_id AND c.user_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Users can delete from own collections" ON public.collection_items;
CREATE POLICY "Users can delete from own collections"
  ON public.collection_items FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM public.collections c
    WHERE c.id = collection_id AND c.user_id = auth.uid()
  ));

-- ===========================================================================
-- Recommendations: events -> taste -> personalized feed
-- ===========================================================================

-- Everything the user does with a product. Saves and shop clicks shape taste;
-- the other events only mark products as seen so the feed stays fresh.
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

-- Fashion-CLIP image embedding per product, written by the catalog pipeline.
CREATE TABLE IF NOT EXISTS public.product_embeddings (
  product_id UUID PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
  embedding vector(512) NOT NULL,
  model_version TEXT NOT NULL DEFAULT 'fashion-clip-v1',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS product_embeddings_hnsw_idx
  ON public.product_embeddings USING hnsw (embedding vector_cosine_ops);

-- Weighted average of the embeddings of everything a user saved or shop-clicked.
CREATE TABLE IF NOT EXISTS public.user_taste_profiles (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  taste_embedding vector(512),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.user_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_embeddings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_taste_profiles ENABLE ROW LEVEL SECURITY;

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

-- Batched event ingest, called by lib/events.ts.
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
      auth.uid(),  -- never trust a client-supplied user_id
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

-- Taste = saves (weight 2) and shop clicks from the last 180 days (weight 3).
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

-- Up to 5 saved/clicked items spread across the user's taste clusters
-- (farthest-point sampling), used as retrieval anchors by the feed.
CREATE OR REPLACE FUNCTION public.select_taste_anchors(
  p_user_id UUID,
  p_max_anchors INTEGER DEFAULT 5
)
RETURNS TABLE (
  anchor_product_id UUID,
  anchor_embedding vector(512)
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  candidate RECORD;
  selected RECORD;
  best_id UUID;
  best_emb vector(512);
  max_min_dist double precision;
  min_dist double precision;
  selected_ids UUID[] := '{}';
  n_selected INTEGER := 0;
  candidate_count INTEGER := 0;
BEGIN
  IF p_user_id IS NULL OR p_max_anchors < 1 THEN
    RETURN;
  END IF;

  CREATE TEMP TABLE tmp_anchor_candidates (
    product_id UUID PRIMARY KEY,
    embedding vector(512) NOT NULL,
    weight INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
  ) ON COMMIT DROP;

  INSERT INTO tmp_anchor_candidates (product_id, embedding, weight, created_at)
  SELECT DISTINCT ON (s.product_id)
    s.product_id,
    pe.embedding,
    s.weight,
    s.created_at
  FROM (
    SELECT si.product_id, 2 AS weight, si.created_at
    FROM public.saved_items si
    WHERE si.user_id = p_user_id
    UNION ALL
    SELECT e.product_id, 3 AS weight, MAX(e.created_at) AS created_at
    FROM public.user_events e
    WHERE e.user_id = p_user_id
      AND e.event_type = 'shop_click'
      AND e.created_at > now() - interval '180 days'
    GROUP BY e.product_id
  ) s
  INNER JOIN public.product_embeddings pe ON pe.product_id = s.product_id
  WHERE pe.embedding IS NOT NULL
  ORDER BY s.product_id, s.weight DESC, s.created_at DESC;

  SELECT COUNT(*)::INTEGER INTO candidate_count FROM tmp_anchor_candidates;

  IF candidate_count = 0 THEN
    RETURN;
  END IF;

  IF candidate_count <= p_max_anchors THEN
    RETURN QUERY
    SELECT tac.product_id, tac.embedding
    FROM tmp_anchor_candidates tac
    ORDER BY tac.weight DESC, tac.created_at DESC;
    RETURN;
  END IF;

  SELECT tac.product_id, tac.embedding
  INTO best_id, best_emb
  FROM tmp_anchor_candidates tac
  ORDER BY tac.weight DESC, tac.created_at DESC
  LIMIT 1;

  selected_ids := ARRAY[best_id];
  anchor_product_id := best_id;
  anchor_embedding := best_emb;
  RETURN NEXT;
  n_selected := 1;

  WHILE n_selected < p_max_anchors LOOP
    max_min_dist := -1;
    best_id := NULL;
    best_emb := NULL;

    FOR candidate IN
      SELECT tac.product_id, tac.embedding
      FROM tmp_anchor_candidates tac
      WHERE NOT (tac.product_id = ANY(selected_ids))
    LOOP
      min_dist := NULL;

      FOR selected IN
        SELECT tac.embedding
        FROM tmp_anchor_candidates tac
        WHERE tac.product_id = ANY(selected_ids)
      LOOP
        min_dist := CASE
          WHEN min_dist IS NULL THEN candidate.embedding <=> selected.embedding
          ELSE LEAST(min_dist, candidate.embedding <=> selected.embedding)
        END;
      END LOOP;

      IF min_dist IS NOT NULL AND min_dist > max_min_dist THEN
        max_min_dist := min_dist;
        best_id := candidate.product_id;
        best_emb := candidate.embedding;
      END IF;
    END LOOP;

    EXIT WHEN best_id IS NULL;

    selected_ids := array_append(selected_ids, best_id);
    anchor_product_id := best_id;
    anchor_embedding := best_emb;
    RETURN NEXT;
    n_selected := n_selected + 1;
  END LOOP;
END;
$$;

-- Discover feed: 70% nearest neighbors of the taste anchors, 30% random
-- exploration, excluding products already seen, hidden or saved.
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
  taste_limit INTEGER := GREATEST((pool_limit * 0.70)::INTEGER, 1);
  explore_limit INTEGER := GREATEST((pool_limit * 0.30)::INTEGER, 1);
  anchor_count INTEGER := 0;
  per_anchor_limit INTEGER := 12;
BEGIN
  CREATE TEMP TABLE tmp_feed_anchors (
    anchor_product_id UUID,
    anchor_embedding vector(512)
  ) ON COMMIT DROP;

  IF p_user_id IS NOT NULL THEN
    SELECT utp.taste_embedding
    INTO taste_emb
    FROM public.user_taste_profiles utp
    WHERE utp.user_id = p_user_id;

    INSERT INTO tmp_feed_anchors (anchor_product_id, anchor_embedding)
    SELECT a.anchor_product_id, a.anchor_embedding
    FROM public.select_taste_anchors(p_user_id, 5) a;

    SELECT COUNT(*)::INTEGER INTO anchor_count FROM tmp_feed_anchors;

    IF anchor_count > 0 THEN
      per_anchor_limit := GREATEST((taste_limit / anchor_count)::INTEGER, 10);
    END IF;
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
  taste_anchors AS (
    SELECT tfa.anchor_product_id, tfa.anchor_embedding
    FROM tmp_feed_anchors tfa
    WHERE p_user_id IS NOT NULL
  ),
  multi_anchor_neighbors AS (
    SELECT
      neighbors.pid,
      MAX(neighbors.sim)::REAL AS bucket_score
    FROM taste_anchors ta
    CROSS JOIN LATERAL (
      SELECT
        el.pid,
        (1 - (pe.embedding <=> ta.anchor_embedding))::REAL AS sim
      FROM eligible el
      INNER JOIN public.product_embeddings pe ON pe.product_id = el.pid
      ORDER BY pe.embedding <=> ta.anchor_embedding
      LIMIT per_anchor_limit
    ) neighbors
    GROUP BY neighbors.pid
  ),
  centroid_neighbors AS (
    SELECT
      e.pid,
      (1 - (pe.embedding <=> taste_emb))::REAL AS bucket_score
    FROM eligible e
    INNER JOIN public.product_embeddings pe ON pe.product_id = e.pid
    WHERE taste_emb IS NOT NULL
      AND anchor_count = 0
    ORDER BY pe.embedding <=> taste_emb
    LIMIT taste_limit
  ),
  taste_bucket AS (
    SELECT ranked.pid, ranked.bucket_score, ranked.bucket
    FROM (
      SELECT
        man.pid,
        man.bucket_score,
        'taste'::TEXT AS bucket
      FROM multi_anchor_neighbors man
      WHERE anchor_count > 0
      UNION ALL
      SELECT
        cn.pid,
        cn.bucket_score,
        'taste'::TEXT AS bucket
      FROM centroid_neighbors cn
    ) ranked
    ORDER BY ranked.bucket_score DESC
    LIMIT taste_limit
  ),
  explore_bucket AS (
    SELECT
      e.pid,
      random()::REAL AS bucket_score,
      'explore'::TEXT AS bucket
    FROM eligible e
    WHERE NOT EXISTS (SELECT 1 FROM taste_bucket tb WHERE tb.pid = e.pid)
    ORDER BY random()
    LIMIT explore_limit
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

-- ===========================================================================
-- Search
-- ===========================================================================

-- Text search: the query is embedded by the embed-search Edge Function.
CREATE OR REPLACE FUNCTION public.search_products_by_embedding(
  p_embedding vector(512),
  p_limit INTEGER DEFAULT 40
)
RETURNS TABLE (
  product_id UUID,
  score REAL
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_embedding IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    (1 - (pe.embedding <=> p_embedding))::REAL AS score
  FROM public.products p
  INNER JOIN public.product_embeddings pe ON pe.product_id = p.id
  WHERE p.is_active = true
    AND p.image_url IS NOT NULL
    AND pe.embedding IS NOT NULL
  ORDER BY pe.embedding <=> p_embedding
  LIMIT GREATEST(p_limit, 1);
END;
$$;

-- "Search similar" from a product.
CREATE OR REPLACE FUNCTION public.search_similar_products(
  p_product_id UUID,
  p_limit INTEGER DEFAULT 40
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
  source_embedding vector(512);
BEGIN
  IF p_product_id IS NULL THEN
    RETURN;
  END IF;

  SELECT pe.embedding
  INTO source_embedding
  FROM public.product_embeddings pe
  WHERE pe.product_id = p_product_id
    AND pe.embedding IS NOT NULL;

  IF source_embedding IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    (1 - (pe.embedding <=> source_embedding))::REAL AS score
  FROM public.products p
  INNER JOIN public.product_embeddings pe ON pe.product_id = p.id
  WHERE p.is_active = true
    AND p.image_url IS NOT NULL
    AND p.id <> p_product_id
    AND pe.embedding IS NOT NULL
  ORDER BY pe.embedding <=> source_embedding
  LIMIT GREATEST(p_limit, 1);
END;
$$;

-- ===========================================================================
-- RPC access
-- ===========================================================================

GRANT EXECUTE ON FUNCTION public.record_user_events(JSONB) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.select_taste_anchors(UUID, INTEGER) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.get_personalized_feed(UUID, TEXT, INTEGER, INTEGER) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.search_products_by_embedding(vector, INTEGER) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.search_similar_products(UUID, INTEGER) TO authenticated, anon;

COMMIT;
