-- PLA-T056 — a verba do PA passa a ser validada no servidor, não só no navegador.
--
-- Dois defeitos medidos em produção (cfmzkthhgliqelozlmwu) em 18/12/2026:
--
-- 1. O gatilho ativo `zzzz_quote_respects_pa_alcada` resolve o PA com
--    `SELECT p.pa_id FROM public.profiles p WHERE p.id = v_seller`, mas
--    `quotes.seller_id` é o id do usuário autenticado (`enforce_seller_id_owner`
--    faz `NEW.seller_id := auth.uid()`), que casa com `profiles.user_id`, não com
--    `profiles.id` — coluna própria, default `gen_random_uuid()`. Medido:
--    12 dos 14 perfis têm `id <> user_id`, e os 3 perfis com `pa_id` têm TODOS
--    `id <> user_id`. Ou seja, `v_pa_id` sai NULL e a função devolve `NEW` sem
--    validar nada: o gate de alçada está inerte para todo usuário de PA.
--
-- 2. Nem este gatilho nem nenhum outro olha a verba MENSAL — só
--    `limite_alcada`, que é teto por transação. Dois orçamentos, cada um dentro
--    da alçada e juntos acima da verba do mês, passavam os dois. A soma do mês
--    só era conferida no navegador (`useQuoteBuilderState.validateMonthlyBudget`).
--
-- Correção, sem mudar a assinatura nem o gatilho:
--   * o PA do orçamento vem de `COALESCE(NEW.pa_id, perfil do vendedor por
--     user_id)` — `NEW.pa_id` é preenchido no INSERT desde
--     `20261218150000` (`trg_quote_inherit_seller_scope`);
--   * a verba da competência é lida por um helper SECURITY DEFINER, porque a
--     função do gatilho é SECURITY INVOKER e, sob RLS, um vendedor não enxerga
--     orçamento de outro vendedor do mesmo PA — a soma sairia menor do que a
--     real, justamente no caso que este item existe para fechar;
--   * o saldo livre usa os quatro estados da verba
--     (`planejada - reservada - comprometida - consumida`,
--     `src/lib/sicoob/paBudgetState.ts:41-55`), e não a conta antiga
--     `verba_total - verba_consumida`, que libera a mesma verba duas vezes;
--   * entram na soma os orçamentos do mesmo PA e da mesma competência que já
--     estão no fluxo comercial e ainda não viraram pedido; `converted` fica de
--     fora porque o pedido já ocupa a verba em `verba_reservada`/
--     `verba_comprometida` (`pa_budget_apply_state`) e seria contado duas vezes.
--
-- Compatibilidade deliberada com o navegador: competência sem linha em
-- `pa_budgets` é recusada (o front já recusa, com a mesma mensagem) e verba
-- planejada <= 0 não aplica teto mensal (o front também libera, por
-- `budget.verba_total <= 0`). `public.quotes` tem 0 linhas em produção, então
-- nada é reinterpretado retroativamente.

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

-- Preflight: sem o PA resolvido por user_id e sem a conta mensal, o gate volta a
-- ser decorativo.
DO $preflight$
DECLARE
  v_src text;
BEGIN
  SELECT prosrc INTO v_src FROM pg_proc
   WHERE proname = 'quote_respects_pa_alcada' AND pronamespace = 'public'::regnamespace;

  IF v_src IS NULL THEN
    RAISE EXCEPTION 'preflight: função quote_respects_pa_alcada ausente';
  END IF;
  IF v_src LIKE '%quote_status[]%' THEN
    RAISE EXCEPTION 'preflight: função ainda declara quote_status[] (incompatível com quotes.status text)';
  END IF;
  IF v_src NOT LIKE '%p.user_id = v_seller%' THEN
    RAISE EXCEPTION 'preflight: função ainda resolve o PA por profiles.id';
  END IF;
  IF v_src NOT LIKE '%pa_verba_estado_para_orcamento%' THEN
    RAISE EXCEPTION 'preflight: função não consulta a verba da competência';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgrelid = 'public.quotes'::regclass
       AND tgname = 'zzzz_quote_respects_pa_alcada'
  ) THEN
    RAISE EXCEPTION 'preflight: gatilho zzzz_quote_respects_pa_alcada ausente em public.quotes';
  END IF;
END;
$preflight$;
