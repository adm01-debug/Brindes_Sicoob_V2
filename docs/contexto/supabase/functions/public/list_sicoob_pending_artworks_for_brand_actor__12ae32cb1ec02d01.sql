CREATE OR REPLACE FUNCTION public.list_sicoob_pending_artworks_for_brand_actor()
 RETURNS TABLE(artwork_id uuid, order_id uuid, order_number text, cooperative_id uuid, cooperative_name text, version integer, file_path text, created_by uuid, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  SELECT
    av.id,
    av.order_id,
    o.order_number,
    o.cooperative_id,
    c.nome,
    av.version,
    av.file_path,
    av.created_by,
    av.created_at
  FROM public.sicoob_order_artwork_versions av
  JOIN public.sicoob_orders o ON o.id = av.order_id
  LEFT JOIN public.cooperativas c ON c.id = o.cooperative_id
  WHERE av.is_latest
    AND av.status = 'pending'
    AND public.sicoob_actor_has_brand_competence(auth.uid(), av.order_id)
  ORDER BY av.created_at ASC;
$function$
