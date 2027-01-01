-- Volta da E404 (trava da verba do PA): devolve as funcoes ao estado da main
-- (corpos copiados de origin/main), desfazendo o que a migration
-- 20270101090020_e404_trava_verba_pa_orcamento.sql acrescentou:
--   * remove a assinatura de quatro argumentos (p_travar_verba) da
--     pa_verba_estado_para_orcamento e restaura a de tres argumentos (STABLE);
--   * devolve quote_respects_pa_alcada ao corpo da main (SIC-026 + PLA-T056);
--   * reaplica as permissoes originais.
\set ON_ERROR_STOP on
BEGIN;

-- Remove a assinatura com trava criada pela 20270101090020.
DROP FUNCTION IF EXISTS public.pa_verba_estado_para_orcamento(uuid, timestamptz, uuid, boolean);

-- funcao 1: verba mensal do PA (corpo da main, tres argumentos)
CREATE OR REPLACE FUNCTION public.pa_verba_estado_para_orcamento(
  p_pa_id uuid,
  p_competencia timestamptz,
  p_quote_id uuid
)
RETURNS TABLE(configurada boolean, limite_alcada numeric, planejada numeric, disponivel numeric, em_voo numeric)
LANGUAGE plpgsql
STABLE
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

REVOKE ALL ON FUNCTION public.pa_verba_estado_para_orcamento(uuid, timestamptz, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pa_verba_estado_para_orcamento(uuid, timestamptz, uuid) TO authenticated;

COMMENT ON FUNCTION public.pa_verba_estado_para_orcamento(uuid, timestamptz, uuid) IS
  'PLA-T056: estado da verba do PA na competência (saldo livre nos quatro estados e soma dos orçamentos em voo), para o gatilho de alçada ler sem esbarrar na RLS do vendedor.';

-- funcao 2: alcada do PA (corpo da main: SIC-026 + PLA-T056)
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
  IF current_user IN ('postgres', 'supabase_admin', 'service_role', 'supabase_storage_admin') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    v_entering := NEW.status::text = ANY (v_commercial_statuses);
  ELSE
    v_entering := NEW.status::text = ANY (v_commercial_statuses)
      AND (
        OLD.status::text <> ALL (v_commercial_statuses)
        OR NEW.total IS DISTINCT FROM OLD.total
      );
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
    FROM public.pa_verba_estado_para_orcamento(v_pa_id, v_competence, NEW.id);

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

REVOKE ALL ON FUNCTION public.quote_respects_pa_alcada()
  FROM PUBLIC, anon, authenticated;

COMMENT ON FUNCTION public.quote_respects_pa_alcada() IS
  'SIC-026 + PLA-T056: impede gravar orçamento acima da alçada do PA e acima da verba livre da competência, contando os orçamentos do PA ainda em aberto.';

COMMIT;
