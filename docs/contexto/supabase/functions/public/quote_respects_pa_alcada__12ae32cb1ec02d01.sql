CREATE OR REPLACE FUNCTION public.quote_respects_pa_alcada()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_commercial_statuses constant quote_status[] := ARRAY[
    'pending', 'sent', 'pending_approval', 'pending_singular_approval'
  ]::quote_status[];
  v_entering boolean := false;
  v_seller uuid;
  v_pa_id uuid;
  v_limit numeric;
  v_competence timestamptz;
BEGIN
  IF current_user IN ('postgres', 'supabase_admin', 'service_role', 'supabase_storage_admin') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    v_entering := NEW.status = ANY (v_commercial_statuses);
  ELSE
    v_entering := NEW.status = ANY (v_commercial_statuses)
      AND (
        OLD.status <> ALL (v_commercial_statuses)
        OR NEW.total IS DISTINCT FROM OLD.total
      );
  END IF;

  IF NOT v_entering THEN
    RETURN NEW;
  END IF;

  v_seller := COALESCE(NEW.seller_id, auth.uid());
  IF v_seller IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT p.pa_id INTO v_pa_id FROM public.profiles p WHERE p.id = v_seller;
  IF v_pa_id IS NULL THEN
    RETURN NEW;
  END IF;

  v_competence := COALESCE(NEW.created_at, now());
  SELECT b.limite_alcada INTO v_limit
    FROM public.pa_budgets b
   WHERE b.pa_id = v_pa_id
     AND b.ano = EXTRACT(YEAR FROM v_competence)::integer
     AND b.mes = EXTRACT(MONTH FROM v_competence)::integer;

  IF v_limit IS NULL OR v_limit <= 0 OR COALESCE(NEW.total, 0) <= v_limit THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION USING
    ERRCODE = '23514',
    MESSAGE = format(
      'O orçamento (%s) supera a alçada de %s do PA nesta competência. Reduza o valor ou peça aumento de limite antes de enviar.',
      to_char(COALESCE(NEW.total, 0), 'FM9999999990D00'),
      to_char(v_limit, 'FM9999999990D00')
    );
END;
$function$
