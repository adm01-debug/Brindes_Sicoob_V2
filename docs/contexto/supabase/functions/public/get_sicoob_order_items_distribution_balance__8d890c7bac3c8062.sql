CREATE OR REPLACE FUNCTION public.get_sicoob_order_items_distribution_balance(p_order_id uuid)
 RETURNS TABLE(order_item_id uuid, product_name text, quantity integer, distributed_quantity integer, balance integer, destination_count integer, furthest_required_date date)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    oi.id,
    oi.product_name,
    oi.quantity,
    COALESCE(sum(d.quantity), 0)::integer AS distributed_quantity,
    (oi.quantity - COALESCE(sum(d.quantity), 0))::integer AS balance,
    count(d.id)::integer AS destination_count,
    max(d.required_date) AS furthest_required_date
  FROM public.sicoob_order_items oi
  LEFT JOIN public.sicoob_order_item_destinations d ON d.order_item_id = oi.id
  WHERE oi.order_id = p_order_id
    AND EXISTS (SELECT 1 FROM public.sicoob_orders o WHERE o.id = p_order_id)
  GROUP BY oi.id, oi.product_name, oi.quantity
  ORDER BY oi.created_at;
$function$
