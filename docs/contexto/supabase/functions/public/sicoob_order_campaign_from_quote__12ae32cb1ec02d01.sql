CREATE OR REPLACE FUNCTION public.sicoob_order_campaign_from_quote()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.campaign_id IS NULL AND NEW.source_quote_id IS NOT NULL THEN
    SELECT q.campaign_id INTO NEW.campaign_id
    FROM public.quotes q
    WHERE q.id = NEW.source_quote_id;
  END IF;
  RETURN NEW;
END;
$function$
