-- E404: trava da verba do PA durante a conferência e o consumo.
--
-- pa_verba_estado_para_orcamento mantém a assinatura de três argumentos e
-- ganha p_travar_verba boolean com padrão false: quando verdadeiro, a linha da
-- verba do PA no mês é travada (FOR UPDATE) até o fim da transação, para que
-- uma segunda gravação simultânea do mesmo PA espere o commit da primeira e
-- releia o saldo já consumido. As chamadas de leitura de três argumentos
-- seguem iguais e sem espera. Retorno, permissões e regra de competência
-- (E650) inalterados. A função passa a VOLATILE porque lê com trava.
--
-- A função é redefinida pela mesma assinatura (CREATE OR REPLACE), então as
-- permissões originais (só service_role e authenticated, com o helper sendo
-- chamado pelo gatilho SECURITY INVOKER) são reaplicadas logo abaixo, inclusive
-- para PUBLIC e anon.
--
-- quote_respects_pa_alcada não muda de régua: só passa a pedir a trava na chamada
-- da verba (p_travar_verba = true).
--
-- Desfazer: supabase/volta/20270101090000_e404_consolida_validacoes_orcamento.volta.sql

-- A versão de três argumentos (sem trava) sai: a nova assinatura atende tanto
-- as leituras (três argumentos, p_travar_verba = false) quanto a conferência
-- de alçada (quatro argumentos, p_travar_verba = true), sem ambiguidade.
DROP FUNCTION IF EXISTS public.pa_verba_estado_para_orcamento(uuid, timestamptz, uuid);

CREATE OR REPLACE FUNCTION public.pa_verba_estado_para_orcamento(
  p_pa_id uuid,
  p_competencia timestamptz,
  p_quote_id uuid,
  p_travar_verba boolean DEFAULT false
)
RETURNS TABLE(configurada boolean, limite_alcada numeric, planejada numeric, disponivel numeric, em_voo numeric)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_em_voo_statuses constant text[] := ARRAY[
    'pending', 'sent', 'pending_approval', 'pending_singular_approval',
    'approved', 'approved_singular'
  ];
  v_ano integer := EXTRACT(YEAR FROM (p_competencia AT TIME ZONE 'America/Sao_Paulo'))::integer;
  v_mes integer := EXTRACT(MONTH FROM (p_competencia AT TIME ZONE 'America/Sao_Paulo'))::integer;
  v_budget public.pa_budgets%ROWTYPE;
  v_planejada numeric;
BEGIN
  IF p_pa_id IS NULL THEN
    RETURN QUERY SELECT false, NULL::numeric, NULL::numeric, NULL::numeric, 0::numeric;
    RETURN;
  END IF;
  IF COALESCE(p_travar_verba, false) THEN
    PERFORM 1
       FROM public.pa_budgets b
      WHERE b.pa_id = p_pa_id AND b.ano = v_ano AND b.mes = v_mes
        FOR UPDATE;
  END IF;
  SELECT * INTO v_budget
    FROM public.pa_budgets b
   WHERE b.pa_id = p_pa_id AND b.ano = v_ano AND b.mes = v_mes;
  IF NOT FOUND THEN
    RETURN QUERY SELECT false, NULL::numeric, NULL::numeric, NULL::numeric, 0::numeric;
    RETURN;
  END IF;
  -- Mesma leitura de `readPaBudgetAmounts`: planejada cai para `verba_total`
  -- quando `verba_planejada` ainda não foi preenchida.
  v_planejada := COALESCE(NULLIF(v_budget.verba_planejada, 0), v_budget.verba_total, 0);
  RETURN QUERY
  SELECT
    true,
    v_budget.limite_alcada,
    v_planejada,
    v_planejada
      - COALESCE(v_budget.verba_reservada, 0)
      - COALESCE(v_budget.verba_comprometida, 0)
      - COALESCE(v_budget.verba_consumida, 0),
    COALESCE((
      SELECT sum(COALESCE(q.total, 0))
        FROM public.quotes q
       WHERE q.pa_id = p_pa_id
         AND (p_quote_id IS NULL OR q.id <> p_quote_id)
         AND q.deleted_at IS NULL
         AND COALESCE(q.is_latest_version, true) IS TRUE
         AND q.status::text = ANY (v_em_voo_statuses)
         AND EXTRACT(YEAR FROM (COALESCE(q.created_at, now()) AT TIME ZONE 'America/Sao_Paulo'))::integer = v_ano
         AND EXTRACT(MONTH FROM (COALESCE(q.created_at, now()) AT TIME ZONE 'America/Sao_Paulo'))::integer = v_mes
    ), 0);
END;
$function$;

REVOKE ALL ON FUNCTION public.pa_verba_estado_para_orcamento(uuid, timestamptz, uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pa_verba_estado_para_orcamento(uuid, timestamptz, uuid, boolean) TO service_role, authenticated;


CREATE OR REPLACE FUNCTION public.quote_respects_pa_alcada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_commercial_statuses constant text[] := ARRAY[
    'pending', 'sent', 'pending_approval', 'pending_singular_approval'
  ];
  v_entering boolean := false;
  v_seller uuid;
  v_pa_id uuid;
  v_competence timestamptz;
  v_verba record;
  v_total numeric;
BEGIN
  -- Nao pula pelo `current_user`: o gatilho `zzzz_quote_respects_pa_alcada` roda a
  -- serviço (o mesmo de `bulk_update_quote_status_atomic`, que é SECURITY DEFINER),
  -- então `current_user` é o dono e a conferência nunca acontecia no avanço de
  -- status. O superusuário só é dispensado quando não há ator de sessão
  -- (`auth.uid()` vazio), que é o caso de carga e manutenção.
  IF current_user IN ('postgres', 'supabase_admin', 'service_role', 'supabase_storage_admin')
     AND auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  -- `NEW.status` já em `v_commercial_statuses` e apenas com o `total` alterado
  -- também consome verba: antes a condição só olhava a ENTRADA no fluxo
  -- comercial e a troca `draft` -> `pending_singular_approval` (as duas pontas
  -- dentro da lista) passava sem conferir alçada nem saldo do PA.
  IF TG_OP = 'INSERT' THEN
    v_entering := NEW.status::text = ANY (v_commercial_statuses);
  ELSE
    v_entering := (NEW.status::text = ANY (v_commercial_statuses)
                   AND OLD.status::text <> ALL (v_commercial_statuses))
                  OR (NEW.status::text = ANY (v_commercial_statuses)
                      AND NEW.total IS DISTINCT FROM OLD.total);
  END IF;
  IF NOT v_entering THEN
    RETURN NEW;
  END IF;
  v_seller := COALESCE(NEW.seller_id, auth.uid());
  -- PLA-T056: `seller_id` é o usuário autenticado, que casa com
  -- `profiles.user_id`. A versão anterior procurava por `profiles.id` e nunca
  -- achava o PA. `NEW.pa_id` vem na frente por ser o vínculo gravado no próprio
  -- orçamento.
  v_pa_id := NEW.pa_id;
  IF v_pa_id IS NULL AND v_seller IS NOT NULL THEN
    SELECT p.pa_id INTO v_pa_id FROM public.profiles p WHERE p.user_id = v_seller;
  END IF;
  IF v_pa_id IS NULL THEN
    RETURN NEW;
  END IF;
  v_total := COALESCE(NEW.total, 0);
  v_competence := COALESCE(NEW.created_at, now());
  SELECT * INTO v_verba
    FROM public.pa_verba_estado_para_orcamento(v_pa_id, v_competence, NEW.id, true);
  IF NOT v_verba.configurada THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = 'A verba desta competência ainda não foi configurada para o seu PA.';
  END IF;
  IF COALESCE(v_verba.limite_alcada, 0) > 0 AND v_total > v_verba.limite_alcada THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = format(
        'O orçamento (%s) supera a alçada de %s do PA nesta competência. Reduza o valor ou peça aumento de limite antes de enviar.',
        to_char(v_total, 'FM9999999990D00'),
        to_char(v_verba.limite_alcada, 'FM9999999990D00')
      );
  END IF;
  -- Verba planejada <= 0 significa competência sem teto definido: o navegador
  -- também libera nesse caso (`budget.verba_total <= 0`).
  IF COALESCE(v_verba.planejada, 0) > 0
     AND v_total + COALESCE(v_verba.em_voo, 0) > COALESCE(v_verba.disponivel, 0) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = format(
        'A verba do PA nesta competência não cobre este orçamento: saldo livre de %s, %s já comprometido em orçamentos em aberto e %s solicitado.',
        to_char(v_verba.disponivel, 'FM9999999990D00'),
        to_char(COALESCE(v_verba.em_voo, 0), 'FM9999999990D00'),
        to_char(v_total, 'FM9999999990D00')
      );
  END IF;
  RETURN NEW;
END;
$function$;
-- Preflight: confirma que a verba tem o parâmetro de trava e que a conferência
-- de alçada pede a trava.
DO $preflight_e404$
DECLARE
  v_src text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc
     WHERE proname = 'pa_verba_estado_para_orcamento'
       AND pronamespace = 'public'::regnamespace
       AND pg_get_function_identity_arguments(oid) LIKE '%p_travar_verba boolean%'
  ) THEN
    RAISE EXCEPTION 'preflight: pa_verba_estado_para_orcamento sem parâmetro de trava';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_proc
     WHERE proname = 'pa_verba_estado_para_orcamento'
       AND pronamespace = 'public'::regnamespace
       AND pg_get_function_identity_arguments(oid) NOT LIKE '%p_travar_verba boolean%'
  ) THEN
    RAISE EXCEPTION 'preflight: pa_verba_estado_para_orcamento ainda tem a sobrecarga de três argumentos';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc
     WHERE proname = 'pa_verba_estado_para_orcamento'
       AND pronamespace = 'public'::regnamespace
       AND prosrc LIKE '%FOR UPDATE%'
  ) THEN
    RAISE EXCEPTION 'preflight: pa_verba_estado_para_orcamento não trava a verba';
  END IF;
  SELECT prosrc INTO v_src FROM pg_proc
   WHERE proname = 'quote_respects_pa_alcada'
     AND pronamespace = 'public'::regnamespace;
  IF v_src IS NULL OR v_src NOT LIKE '%pa_verba_estado_para_orcamento(v_pa_id, v_competence, NEW.id, true)%' THEN
    RAISE EXCEPTION 'preflight: quote_respects_pa_alcada não pede a trava da verba';
  END IF;
  -- A conferência não pode voltar a pular o ator logado: o gatilho roda sob o
  -- `SECURITY DEFINER` do `bulk_update_quote_status_atomic` e o `current_user`
  -- é o dono da tabela, não o usuário da sessão.
  IF v_src NOT LIKE '%auth.uid() IS NULL%' THEN
    RAISE EXCEPTION 'preflight: quote_respects_pa_alcada dispensa o ator logado';
  END IF;
END;
$preflight_e404$;
