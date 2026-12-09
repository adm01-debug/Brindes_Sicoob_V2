CREATE OR REPLACE FUNCTION public.webhook_configs_limite_de_destinos()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
BEGIN
  IF (SELECT count(*) FROM public.webhook_configs) >= 30 THEN
    RAISE EXCEPTION 'limite de 30 destinos de notificação atingido'
      USING ERRCODE = '54000';
  END IF;
  RETURN NEW;
END;
$function$
