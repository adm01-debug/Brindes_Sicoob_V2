CREATE OR REPLACE FUNCTION public.get_client_seasonality_para_lembrete(_client_id text, _months integer DEFAULT 24)
 RETURNS TABLE(year integer, month integer, quotes_count integer, total_revenue numeric, avg_ticket numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  SELECT
    EXTRACT(YEAR FROM q.created_at)::integer AS year,
    EXTRACT(MONTH FROM q.created_at)::integer AS month,
    count(*)::integer AS quotes_count,
    COALESCE(sum(q.total), 0)::numeric AS total_revenue,
    COALESCE(avg(q.total), 0)::numeric AS avg_ticket
  FROM public.quotes q
  WHERE q.client_id = _client_id
    AND q.status IN ('sent', 'viewed', 'approved', 'converted', 'pending_approval')
    AND q.created_at >= now() - make_interval(months => GREATEST(1, LEAST(_months, 60)))
  GROUP BY 1, 2
  ORDER BY 1, 2
$function$
