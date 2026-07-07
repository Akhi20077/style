-- Semantic product search by Fashion-CLIP embedding vector.
-- Run in Supabase Dashboard → SQL Editor after 018_multi_anchor_feed.sql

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

CREATE OR REPLACE FUNCTION public.search_products_text(
  p_query TEXT,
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
  tokens TEXT[];
  token TEXT;
BEGIN
  tokens := regexp_split_to_array(lower(trim(COALESCE(p_query, ''))), '\s+');

  IF array_length(tokens, 1) IS NULL OR trim(COALESCE(p_query, '')) = '' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    (
      CASE WHEN lower(p.title) = lower(trim(p_query)) THEN 1.0
           WHEN lower(p.title) LIKE lower(trim(p_query)) || '%' THEN 0.9
           ELSE 0.75
      END
      + LEAST(array_length(tokens, 1), 3) * 0.02
    )::REAL AS score
  FROM public.products p
  LEFT JOIN public.brands b ON b.id = p.brand_id
  WHERE p.is_active = true
    AND p.image_url IS NOT NULL
    AND NOT EXISTS (
      SELECT 1
      FROM unnest(tokens) AS t
      WHERE length(t) > 0
        AND lower(p.title) NOT LIKE '%' || t || '%'
        AND lower(COALESCE(p.category, '')) NOT LIKE '%' || t || '%'
        AND lower(COALESCE(b.name, '')) NOT LIKE '%' || t || '%'
    )
  ORDER BY score DESC, p.created_at DESC
  LIMIT GREATEST(p_limit, 1);
END;
$$;

GRANT EXECUTE ON FUNCTION public.search_products_by_embedding(vector, INTEGER) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.search_products_text(TEXT, INTEGER) TO authenticated, anon;
