-- Faster Discover feed. Ranking is the same as 003; two things change:
--
-- 1. Taste candidates come from the vector index. In 003 each anchor's
--    nearest-neighbor search joined against "products the user hasn't seen",
--    which stops Postgres from using the HNSW index: it computed the distance
--    to every product and sorted them, once per anchor (5 full scans; the cost
--    grows with the catalog). Now each anchor asks the index for its nearest
--    ann_candidates products, and seen / hidden / saved / inactive products are
--    dropped afterwards. If that leaves too few (a user who has already seen
--    most of a style), it falls back to the exact search.
--
-- 2. The product rows come back in the same call (new `product` column), so the
--    app makes one request instead of two. variants/options are left out: the
--    app never shows them and they were most of the payload.
--
-- The new column is extra, so older app builds that read only product_id and
-- score keep working.
-- Try it before deploying: python3 scripts/eval_feed.py --with supabase/migrations/004_faster_feed.sql

BEGIN;

DROP FUNCTION IF EXISTS public.get_personalized_feed(UUID, TEXT, INTEGER, INTEGER);

CREATE FUNCTION public.get_personalized_feed(
  p_user_id UUID DEFAULT NULL,
  p_session_id TEXT DEFAULT NULL,
  p_limit INTEGER DEFAULT 60,
  p_board_size INTEGER DEFAULT 8
)
RETURNS TABLE (
  product_id UUID,
  score REAL,
  product JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  -- Tuning knobs (same as 003, plus ann_candidates) ---------------------------
  explore_share REAL := 0.125;
  explore_slots INTEGER := GREATEST(ROUND(p_board_size * explore_share)::INTEGER, 1);
  taste_slots INTEGER := GREATEST(p_board_size - explore_slots, 1);
  hide_window INTERVAL := interval '90 days';
  max_hides INTEGER := 50;
  hide_penalty REAL := 0.5;
  hide_block_sim REAL := 0.92;
  ann_candidates INTEGER := 200;  -- nearest products fetched from the index per anchor
  -- -------------------------------------------------------------------------
  taste_emb vector(512);
  pool_limit INTEGER := GREATEST(p_limit * 2, 80);
  taste_limit INTEGER := GREATEST((pool_limit * 0.70)::INTEGER, 1);
  explore_limit INTEGER := GREATEST((pool_limit * 0.30)::INTEGER, 1);
  anchor_count INTEGER := 0;
  per_anchor_limit INTEGER := 12;
  candidate_count INTEGER := 0;
BEGIN
  CREATE TEMP TABLE tmp_feed_anchors (
    anchor_product_id UUID,
    anchor_embedding vector(512)
  ) ON COMMIT DROP;

  CREATE TEMP TABLE tmp_feed_hides (
    hide_embedding vector(512)
  ) ON COMMIT DROP;

  -- Everything the user must not be shown again: seen, hidden or saved.
  CREATE TEMP TABLE tmp_feed_excluded (
    excluded_id UUID PRIMARY KEY
  ) ON COMMIT DROP;

  CREATE TEMP TABLE tmp_taste_candidates (
    pid UUID PRIMARY KEY,
    anchor_sim REAL NOT NULL
  ) ON COMMIT DROP;

  INSERT INTO tmp_feed_excluded (excluded_id)
  SELECT e.product_id
  FROM public.user_events e
  WHERE e.event_type IN ('impression', 'dwell', 'shop_click', 'carousel_swipe', 'save')
    AND (
      (p_user_id IS NOT NULL AND e.user_id = p_user_id AND e.created_at > now() - interval '90 days')
      OR (p_session_id IS NOT NULL AND e.session_id = p_session_id)
    )
  UNION
  SELECT e.product_id
  FROM public.user_events e
  WHERE p_user_id IS NOT NULL
    AND e.user_id = p_user_id
    AND e.event_type = 'hide'
    AND e.created_at > now() - interval '30 days'
  UNION
  SELECT si.product_id
  FROM public.saved_items si
  WHERE p_user_id IS NOT NULL AND si.user_id = p_user_id;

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

    INSERT INTO tmp_feed_hides (hide_embedding)
    SELECT pe.embedding
    FROM (
      SELECT e.product_id AS hidden_id, MAX(e.created_at) AS hidden_at
      FROM public.user_events e
      WHERE e.user_id = p_user_id
        AND e.event_type = 'hide'
        AND e.created_at > now() - hide_window
      GROUP BY e.product_id
      ORDER BY MAX(e.created_at) DESC
      LIMIT max_hides
    ) h
    INNER JOIN public.product_embeddings pe ON pe.product_id = h.hidden_id;
  END IF;

  IF anchor_count > 0 THEN
    -- The index returns at most hnsw.ef_search rows per scan (default 40).
    PERFORM set_config('hnsw.ef_search', ann_candidates::TEXT, true);

    -- Index search per anchor, then drop excluded products; keep each anchor's
    -- best per_anchor_limit * 2 (the same quota 003 used).
    INSERT INTO tmp_taste_candidates (pid, anchor_sim)
    SELECT r.pid, MAX(r.sim)
    FROM (
      SELECT
        n.pid,
        n.sim,
        ROW_NUMBER() OVER (PARTITION BY ta.anchor_product_id ORDER BY n.sim DESC) AS rn
      FROM tmp_feed_anchors ta
      CROSS JOIN LATERAL (
        SELECT
          pe.product_id AS pid,
          (1 - (pe.embedding <=> ta.anchor_embedding))::REAL AS sim
        FROM public.product_embeddings pe
        ORDER BY pe.embedding <=> ta.anchor_embedding
        LIMIT ann_candidates
      ) n
      INNER JOIN public.products p
        ON p.id = n.pid AND p.is_active = true AND p.image_url IS NOT NULL
      WHERE NOT EXISTS (SELECT 1 FROM tmp_feed_excluded x WHERE x.excluded_id = n.pid)
    ) r
    WHERE r.rn <= per_anchor_limit * 2
    GROUP BY r.pid;

    SELECT COUNT(*)::INTEGER INTO candidate_count FROM tmp_taste_candidates;

    -- Too few left after exclusions: exact search over every eligible product.
    -- The "+ 0" keeps the planner off the vector index: with the index it would
    -- fetch the same nearest products again, find them all excluded, and return
    -- nothing.
    IF candidate_count < LEAST(taste_limit, anchor_count * per_anchor_limit) / 2 THEN
      DELETE FROM tmp_taste_candidates;

      INSERT INTO tmp_taste_candidates (pid, anchor_sim)
      SELECT neighbors.pid, MAX(neighbors.sim)
      FROM tmp_feed_anchors ta
      CROSS JOIN LATERAL (
        SELECT
          p.id AS pid,
          (1 - (pe.embedding <=> ta.anchor_embedding))::REAL AS sim
        FROM public.products p
        INNER JOIN public.product_embeddings pe ON pe.product_id = p.id
        WHERE p.is_active = true
          AND p.image_url IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM tmp_feed_excluded x WHERE x.excluded_id = p.id)
        ORDER BY (pe.embedding <=> ta.anchor_embedding) + 0
        LIMIT per_anchor_limit * 2
      ) neighbors
      GROUP BY neighbors.pid;
    END IF;
  ELSIF taste_emb IS NOT NULL THEN
    -- Legacy: a taste vector but no anchors. Exact search ("+ 0", see above).
    INSERT INTO tmp_taste_candidates (pid, anchor_sim)
    SELECT p.id, (1 - (pe.embedding <=> taste_emb))::REAL
    FROM public.products p
    INNER JOIN public.product_embeddings pe ON pe.product_id = p.id
    WHERE p.is_active = true
      AND p.image_url IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM tmp_feed_excluded x WHERE x.excluded_id = p.id)
    ORDER BY (pe.embedding <=> taste_emb) + 0
    LIMIT taste_limit * 2;
  END IF;

  RETURN QUERY
  WITH
  taste_scored AS (
    SELECT
      tc.pid,
      tc.anchor_sim,
      COALESCE(
        (SELECT MAX(1 - (pe.embedding <=> th.hide_embedding)) FROM tmp_feed_hides th),
        0
      )::REAL AS hide_sim
    FROM tmp_taste_candidates tc
    INNER JOIN public.product_embeddings pe ON pe.product_id = tc.pid
  ),
  taste_bucket AS (
    SELECT
      ts.pid,
      (ts.anchor_sim - hide_penalty * ts.hide_sim)::REAL AS taste_score
    FROM taste_scored ts
    WHERE ts.hide_sim < hide_block_sim
    ORDER BY taste_score DESC
    LIMIT taste_limit
  ),
  -- Random sample first, then check against hides: comparing every eligible
  -- product with every hide would be far more work than the feed itself.
  explore_sample AS (
    SELECT p.id AS pid, random() AS draw
    FROM public.products p
    WHERE p.is_active = true
      AND p.image_url IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM tmp_feed_excluded x WHERE x.excluded_id = p.id)
      AND NOT EXISTS (SELECT 1 FROM taste_bucket tb WHERE tb.pid = p.id)
    ORDER BY draw
    LIMIT explore_limit * 2
  ),
  explore_bucket AS (
    SELECT es.pid, es.draw
    FROM explore_sample es
    LEFT JOIN public.product_embeddings pe ON pe.product_id = es.pid
    WHERE pe.embedding IS NULL
      OR NOT EXISTS (
        SELECT 1 FROM tmp_feed_hides th
        WHERE 1 - (pe.embedding <=> th.hide_embedding) >= hide_block_sim
      )
    ORDER BY es.draw
    LIMIT explore_limit
  ),
  -- Board b gets taste ranks [b*taste_slots, (b+1)*taste_slots) in its first
  -- slots and explore ranks [b*explore_slots, ...) in its last ones. When a
  -- bucket runs out, the other one fills the remaining positions.
  slotted AS (
    SELECT
      ranked.pid,
      ranked.rn / taste_slots AS board,
      ranked.rn % taste_slots AS slot
    FROM (
      SELECT tb.pid, ROW_NUMBER() OVER (ORDER BY tb.taste_score DESC) - 1 AS rn
      FROM taste_bucket tb
    ) ranked
    UNION ALL
    SELECT
      ranked.pid,
      ranked.rn / explore_slots AS board,
      taste_slots + ranked.rn % explore_slots AS slot
    FROM (
      SELECT eb.pid, ROW_NUMBER() OVER (ORDER BY eb.draw) - 1 AS rn
      FROM explore_bucket eb
    ) ranked
  ),
  ordered AS (
    SELECT s.pid, ROW_NUMBER() OVER (ORDER BY s.board, s.slot) AS pos
    FROM slotted s
  )
  SELECT
    o.pid,
    (1.0 - o.pos::REAL / (p_limit + 1))::REAL,
    -- Same shape as the app's products select (lib/recommendations.ts).
    jsonb_build_object(
      'id', p.id,
      'title', p.title,
      'price', p.price,
      'compare_at_price', p.compare_at_price,
      'image_url', p.image_url,
      'images', p.images,
      'source_url', p.source_url,
      'category', p.category,
      'tags', p.tags,
      'brands', CASE WHEN b.id IS NULL THEN NULL ELSE jsonb_build_object('name', b.name) END,
      'created_at', p.created_at
    )
  FROM ordered o
  INNER JOIN public.products p ON p.id = o.pid
  LEFT JOIN public.brands b ON b.id = p.brand_id
  WHERE o.pos <= p_limit
  ORDER BY o.pos;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_personalized_feed(UUID, TEXT, INTEGER, INTEGER) TO authenticated, anon;

COMMIT;
