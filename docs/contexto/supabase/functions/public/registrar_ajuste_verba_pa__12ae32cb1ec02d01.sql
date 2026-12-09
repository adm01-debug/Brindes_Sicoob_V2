CREATE OR REPLACE FUNCTION public.registrar_ajuste_verba_pa()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_ator uuid := auth.uid();
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.pa_budget_adjustments
      (pa_budget_id, pa_id, ano, mes, campo, valor_anterior, valor_novo, actor_id, observacoes)
    VALUES (NEW.id, NEW.pa_id, NEW.ano, NEW.mes, 'criacao', NULL, NEW.verba_total, v_ator, NEW.observacoes);
    RETURN NEW;
  END IF;

  -- So registra o que mudou de fato: edicao que reenvia o mesmo valor nao polui a trilha.
  IF OLD.verba_total IS DISTINCT FROM NEW.verba_total THEN
    INSERT INTO public.pa_budget_adjustments
      (pa_budget_id, pa_id, ano, mes, campo, valor_anterior, valor_novo, actor_id, observacoes)
    VALUES (NEW.id, NEW.pa_id, NEW.ano, NEW.mes, 'verba_total', OLD.verba_total, NEW.verba_total, v_ator, NEW.observacoes);
  END IF;

  IF OLD.limite_alcada IS DISTINCT FROM NEW.limite_alcada THEN
    INSERT INTO public.pa_budget_adjustments
      (pa_budget_id, pa_id, ano, mes, campo, valor_anterior, valor_novo, actor_id, observacoes)
    VALUES (NEW.id, NEW.pa_id, NEW.ano, NEW.mes, 'limite_alcada', OLD.limite_alcada, NEW.limite_alcada, v_ator, NEW.observacoes);
  END IF;

  IF OLD.observacoes IS DISTINCT FROM NEW.observacoes THEN
    INSERT INTO public.pa_budget_adjustments
      (pa_budget_id, pa_id, ano, mes, campo, actor_id, observacoes)
    VALUES (NEW.id, NEW.pa_id, NEW.ano, NEW.mes, 'observacoes', v_ator, NEW.observacoes);
  END IF;

  RETURN NEW;
END
$function$
