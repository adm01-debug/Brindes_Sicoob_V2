CREATE OR REPLACE FUNCTION public.sicoob_order_exceeds_board_ceiling(p_order sicoob_orders)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  SELECT COALESCE(
    (
      SELECT c.alcada_superior_threshold > 0
         AND p_order.total_amount > c.alcada_superior_threshold
        FROM public.cooperativas c
       WHERE c.id = p_order.cooperative_id
    ),
    false
  );
$function$
