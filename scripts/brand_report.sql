-- Brand report: weekly views, saves and shop clicks per brand.
-- Read-only. Paste into the Supabase SQL Editor and run.
-- Change the interval to cover a longer period, or uncomment the brand filter
-- to make a report for one brand you're pitching.
--
-- viewers / savers / clickers count distinct people; no personal details are
-- included, so the output is safe to share with a brand.

SELECT
  b.name                                                   AS brand,
  date_trunc('week', e.created_at)::date                   AS week,
  COUNT(*) FILTER (WHERE e.event_type = 'impression')      AS views,
  COUNT(DISTINCT e.user_id) FILTER (WHERE e.event_type = 'impression') AS viewers,
  COUNT(*) FILTER (WHERE e.event_type = 'save')            AS saves,
  COUNT(DISTINCT e.user_id) FILTER (WHERE e.event_type = 'save') AS savers,
  COUNT(*) FILTER (WHERE e.event_type = 'shop_click')      AS shop_clicks,
  COUNT(DISTINCT e.user_id) FILTER (WHERE e.event_type = 'shop_click') AS clickers,
  ROUND(
    100.0 * COUNT(*) FILTER (WHERE e.event_type = 'shop_click')
      / NULLIF(COUNT(*) FILTER (WHERE e.event_type = 'impression'), 0),
    2
  )                                                        AS click_rate_pct
FROM public.user_events e
JOIN public.products p ON p.id = e.product_id
JOIN public.brands   b ON b.id = p.brand_id
WHERE e.created_at >= now() - INTERVAL '8 weeks'
  -- AND b.name = 'Brand Name'
GROUP BY b.name, week
ORDER BY week DESC, shop_clicks DESC, saves DESC;

-- Most-saved products for one brand (good for a pitch deck):
-- SELECT p.title, COUNT(*) AS saves
-- FROM public.user_events e
-- JOIN public.products p ON p.id = e.product_id
-- JOIN public.brands   b ON b.id = p.brand_id
-- WHERE e.event_type = 'save' AND b.name = 'Brand Name'
-- GROUP BY p.title ORDER BY saves DESC LIMIT 10;
