CREATE OR REPLACE FUNCTION public.tg_quote_respects_pa_alcada()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_limite numeric;
BEGIN
  IF NEW.pa_id IS NULL
     OR NEW.status::text NOT IN ('pending', 'pending_singular_approval')
     OR OLD.status::text IN ('pending', 'pending_singular_approval') THEN
    RETURN NEW;
  END IF;

  SELECT b.limite_alcada INTO v_limite
    FROM public.pa_budgets b
   WHERE b.pa_id = NEW.pa_id
     AND b.ano = EXTRACT(YEAR FROM (COALESCE(NEW.created_at, now()) AT TIME ZONE 'America/Sao_Paulo'))::integer
     AND b.mes = EXTRACT(MONTH FROM (COALESCE(NEW.created_at, now()) AT TIME ZONE 'America/Sao_Paulo'))::integer;

  IF v_limite IS NULL THEN
    RETURN NEW;
  END IF;

  IF COALESCE(NEW.total, 0) > v_limite THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = format(
        'O orçamento (R$ %s) excede a alçada do PA (R$ %s); peça aumento de alçada antes de enviar.',
        to_char(COALESCE(NEW.total, 0), 'FM999G999G990D00'),
        to_char(v_limite, 'FM999G999G990D00')
      );
  END IF;

  RETURN NEW;
END;
$function$
