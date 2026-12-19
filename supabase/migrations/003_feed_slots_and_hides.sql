-- Discover feed v2: fixed taste/explore slots + "not interested" as a negative signal.
--
-- 1. Fixed slots, which also turns exploration back on. The old explore bucket
--    did `SELECT random() AS bucket_score ... ORDER BY random() LIMIT n`. Postgres
--    evaluates those as ONE expression, so it kept the n rows with the smallest
--    random values and used them as scores (about 0.00-0.003). Explore items
--    then always ranked below every taste match and never reached users.
--    Even without that bug, sorting similarity against random() makes the mix
--    depend on how high similarities run. Now each bucket is ranked on its own
--    and interleaved: in every board of p_board_size (8), 7 slots are taste and
--    1 is explore (explore_share). The returned score is just that order
--    (1.0 = first), which the client already sorts by.
--
-- 2. Hides. Before, "not interested" only hid that one product. Now, for the
--    user's recent hides:
--      - every taste candidate loses hide_penalty * (similarity to the closest
--        hidden item), so items that look like what you rejected sink, even when
--        one of your own older saves is what found them;
--      - near-duplicates of a hidden item (similarity >= hide_block_sim) are dropped
--        from both buckets.
--
-- Same signature and return type as before, so the app needs no change to call it.
-- Try it before deploying: python3 scripts/eval_feed.py --with supabase/migrations/003_feed_slots_and_hides.sql

BEGIN;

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
  -- Tuning knobs ------------------------------------------------------------
  explore_share REAL := 0.125;
  explore_slots INTEGER := GREATEST(ROUND(p_board_size * explore_share)::INTEGER, 1);
  taste_slots INTEGER := GREATEST(p_board_size - explore_slots, 1);
  hide_window INTERVAL := interval '90 days';
  max_hides INTEGER := 50;
  hide_penalty REAL := 0.5;
  hide_block_sim REAL := 0.92;
  -- -------------------------------------------------------------------------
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

  CREATE TEMP TABLE tmp_feed_hides (
    hide_embedding vector(512)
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
  -- Fetch twice the neighbors each anchor needs, so the hide penalty has room
  -- to push some down without starving the taste bucket.
  multi_anchor_neighbors AS (
    SELECT
      neighbors.pid,
      MAX(neighbors.sim)::REAL AS anchor_sim
    FROM tmp_feed_anchors ta
    CROSS JOIN LATERAL (
      SELECT
        el.pid,
        (1 - (pe.embedding <=> ta.anchor_embedding))::REAL AS sim
      FROM eligible el
      INNER JOIN public.product_embeddings pe ON pe.product_id = el.pid
      ORDER BY pe.embedding <=> ta.anchor_embedding
      LIMIT per_anchor_limit * 2
    ) neighbors
    WHERE p_user_id IS NOT NULL
    GROUP BY neighbors.pid
  ),
  centroid_neighbors AS (
    SELECT
      el.pid,
      (1 - (pe.embedding <=> taste_emb))::REAL AS anchor_sim
    FROM eligible el
    INNER JOIN public.product_embeddings pe ON pe.product_id = el.pid
    WHERE taste_emb IS NOT NULL
      AND anchor_count = 0
    ORDER BY pe.embedding <=> taste_emb
    LIMIT taste_limit * 2
  ),
  taste_candidates AS (
    SELECT man.pid, man.anchor_sim FROM multi_anchor_neighbors man WHERE anchor_count > 0
    UNION ALL
    SELECT cn.pid, cn.anchor_sim FROM centroid_neighbors cn
  ),
  taste_scored AS (
    SELECT
      tc.pid,
      tc.anchor_sim,
      COALESCE(
        (SELECT MAX(1 - (pe.embedding <=> th.hide_embedding)) FROM tmp_feed_hides th),
        0
      )::REAL AS hide_sim
    FROM taste_candidates tc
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
  -- Sample first, then check against hides: comparing every eligible product
  -- with every hide would be far more work than the feed itself.
  explore_sample AS (
    SELECT el.pid, random() AS draw
    FROM eligible el
    WHERE NOT EXISTS (SELECT 1 FROM taste_bucket tb WHERE tb.pid = el.pid)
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
    (1.0 - o.pos::REAL / (p_limit + 1))::REAL
  FROM ordered o
  WHERE o.pos <= p_limit
  ORDER BY o.pos;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_personalized_feed(UUID, TEXT, INTEGER, INTEGER) TO authenticated, anon;

COMMIT;
