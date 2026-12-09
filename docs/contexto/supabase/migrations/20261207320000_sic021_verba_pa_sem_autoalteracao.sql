-- SIC-021: verba e alçada do PA só mudam por quem tem autoridade na cooperativa.
--
-- Medido em produção (projeto cfmzkthhgliqelozlmwu, 2026-12-07):
--   * `authenticated` tem UPDATE apenas em verba_total, limite_alcada e
--     observacoes — `verba_consumida`/`verba_planejada`/`verba_reservada`/
--     verba_comprometida já estão fora do alcance do PostgREST, e todas as
--     funções que escrevem essas colunas são SECURITY DEFINER.
--   * O que sobrava aberto era a linha inteira: as policies permissivas
--     (sicoob_merged_ef57a9c715eba979_update, _insert, _delete) aceitam
--     is_gestor_compras() sem escopo de cooperativa, e existe um ramo que
--     deixa o gerente_pa alterar a verba do próprio PA. Resultado: um PA podia
--     elevar a própria alçada (limite_alcada) e um gestor podia apagar ou
--     reescrever verba de outra Singular.
--
-- A trava fica em gatilho, não em policy: policies permissivas se somam por
-- OR e não conseguem restringir o que outra policy libera.

CREATE OR REPLACE FUNCTION public.assert_pa_budget_value_authority()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_pa_id uuid;
BEGIN
  -- Sem JWT (cron, service_role, rotina de manutenção) não há ator a limitar.
  IF auth.uid() IS NULL THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  v_pa_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.pa_id ELSE NEW.pa_id END;

  IF has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  IF public.is_gestor_compras()
     AND EXISTS (
       SELECT 1
         FROM public.postos_atendimento pa
        WHERE pa.id = v_pa_id
          AND pa.cooperativa_id = public.current_user_cooperativa_id()
     ) THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  RAISE EXCEPTION
    'Verba e alçada do posto só podem ser definidas pelo gestor de compras da própria cooperativa.'
    USING ERRCODE = '42501';
END;
$function$;

DROP TRIGGER IF EXISTS trg_pa_budget_value_authority_ins ON public.pa_budgets;
CREATE TRIGGER trg_pa_budget_value_authority_ins
  BEFORE INSERT ON public.pa_budgets
  FOR EACH ROW EXECUTE FUNCTION public.assert_pa_budget_value_authority();

DROP TRIGGER IF EXISTS trg_pa_budget_value_authority_upd ON public.pa_budgets;
CREATE TRIGGER trg_pa_budget_value_authority_upd
  BEFORE UPDATE OF verba_total, limite_alcada ON public.pa_budgets
  FOR EACH ROW EXECUTE FUNCTION public.assert_pa_budget_value_authority();

DROP TRIGGER IF EXISTS trg_pa_budget_value_authority_del ON public.pa_budgets;
CREATE TRIGGER trg_pa_budget_value_authority_del
  BEFORE DELETE ON public.pa_budgets
  FOR EACH ROW EXECUTE FUNCTION public.assert_pa_budget_value_authority();

-- Rollback:
--   DROP TRIGGER trg_pa_budget_value_authority_ins ON public.pa_budgets;
--   DROP TRIGGER trg_pa_budget_value_authority_upd ON public.pa_budgets;
--   DROP TRIGGER trg_pa_budget_value_authority_del ON public.pa_budgets;
--   DROP FUNCTION public.assert_pa_budget_value_authority();
