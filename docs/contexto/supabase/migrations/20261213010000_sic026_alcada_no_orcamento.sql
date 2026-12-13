-- SIC-026 — a alcada do PA tambem vale na etapa de orcamento.
--
-- O pedido ja era validado no servidor por `confirm_sicoob_order`
-- (20260911143000): total acima de `pa_budgets.limite_alcada` exige solicitacao
-- formal de aprovacao (23514). O orcamento, porem, so tinha a trava no
-- navegador (`useQuoteBuilderState.validateTransactionLimit`): um cliente que
-- nao a executasse gravava o orcamento acima da alcada, consumia a aprovacao da
-- Singular e so era recusado na confirmacao do pedido.
--
-- Auditado em 2026-12-12: nenhuma das sete funcoes que leem `limite_alcada`
-- toca em `quotes`, e dos 18 gatilhos de `public.quotes` nenhum valida alcada.
-- A cadeia de gravacao (`save_quote_atomic_idempotent_attested` ->
-- `save_quote_atomic_idempotent` -> `save_quote_atomic`) e SECURITY INVOKER, de
-- modo que o gatilho abaixo roda como o usuario chamador e vale para todos os
-- caminhos de escrita do orcamento, sem reescrever a funcao de gravacao.
--
-- Regra (espelha `validateTransactionLimit` do front):
--   * alcada = `pa_budgets.limite_alcada` do PA do vendedor do orcamento na
--     competencia do proprio orcamento (`created_at`) — a mesma competencia que
--     `check_budget_availability` usa no pedido;
--   * PA sem alcada configurada (nulo ou <= 0) nao bloqueia, como no front
--     (`if (limit <= 0 || total <= limit) return true`);
--   * so a entrada no fluxo comercial e validada (`pending`, `sent`,
--     `pending_approval`, `pending_singular_approval`) e o aumento de valor de
--     orcamento ja enviado; `draft`/`revision` nao reservam verba, e a decisao
--     da Singular/do cliente sobre orcamento legado nao pode falhar por causa
--     de dado anterior a esta regra;
--   * servico e manutencao (`postgres`, `supabase_admin`, `service_role`) nao
--     sao validados, para que migrations, seeds e reprocessamentos continuem
--     funcionando.
--
-- Reversao (ver CONTRIBUTING.md):
--   DROP TRIGGER IF EXISTS zzzz_quote_respects_pa_alcada ON public.quotes;
--   DROP FUNCTION IF EXISTS public.quote_respects_pa_alcada();

CREATE OR REPLACE FUNCTION public.quote_respects_pa_alcada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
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
$function$;

REVOKE ALL ON FUNCTION public.quote_respects_pa_alcada()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS zzzz_quote_respects_pa_alcada ON public.quotes;
CREATE TRIGGER zzzz_quote_respects_pa_alcada
BEFORE INSERT OR UPDATE OF total, status ON public.quotes
FOR EACH ROW EXECUTE FUNCTION public.quote_respects_pa_alcada();

COMMENT ON FUNCTION public.quote_respects_pa_alcada() IS
  'SIC-026: impede gravar orçamento acima da alçada do PA na etapa de orçamento, igual ao pedido.';
