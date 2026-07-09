-- Find products similar to a given product via its stored Fashion-CLIP embedding.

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

GRANT EXECUTE ON FUNCTION public.search_similar_products(UUID, INTEGER) TO authenticated, anon;
