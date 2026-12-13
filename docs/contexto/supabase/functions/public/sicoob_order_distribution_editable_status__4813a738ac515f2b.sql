CREATE OR REPLACE FUNCTION public.sicoob_order_distribution_editable_status(p_status text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT p_status IN (
    'draft', 'pending', 'waiting_approval', 'escalated_to_board', 'confirmed',
    'logistic', 'in_production'
  );
$function$
