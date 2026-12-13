CREATE OR REPLACE FUNCTION public.list_quotes_due_for_bitrix_retry(p_limit integer DEFAULT 20)
 RETURNS TABLE(quote_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  SELECT quote.id
  FROM public.quotes AS quote
  WHERE quote.bitrix_sync_status = 'failed'
    AND quote.bitrix_sync_next_retry_at IS NOT NULL
    AND quote.bitrix_sync_next_retry_at <= now()
    AND quote.deleted_at IS NULL
  ORDER BY quote.bitrix_sync_next_retry_at ASC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 20), 1), 50);
$function$
