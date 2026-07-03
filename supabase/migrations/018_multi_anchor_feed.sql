-- Multi-anchor feed: retrieve neighbors per saved/clicked item instead of one centroid.
-- Diverse anchors (farthest-point sampling) cover multiple taste clusters.
-- Run in Supabase Dashboard → SQL Editor after 017_save_shop_taste.sql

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

GRANT EXECUTE ON FUNCTION public.select_taste_anchors(UUID, INTEGER) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.get_personalized_feed(UUID, TEXT, INTEGER, INTEGER) TO authenticated, anon;
