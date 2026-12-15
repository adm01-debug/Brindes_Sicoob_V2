CREATE OR REPLACE FUNCTION public.quote_campaign_ativa()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_status text;
BEGIN
  IF NEW.campaign_id IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT c.status INTO v_status FROM public.sicoob_campaigns c WHERE c.id = NEW.campaign_id;
  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Campanha % não encontrada.', NEW.campaign_id USING ERRCODE = '23503';
  END IF;
  IF v_status NOT IN ('ativa', 'rascunho') THEN
    RAISE EXCEPTION 'Campanha % está % e não aceita novos orçamentos.', NEW.campaign_id, v_status
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$
