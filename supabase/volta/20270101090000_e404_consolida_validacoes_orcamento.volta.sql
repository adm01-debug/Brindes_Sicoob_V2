-- Volta da E404: restaura as tres funcoes exatamente como estavam na main antes da
-- migration 20270101090000_e404_consolida_validacoes_orcamento.sql e da
-- 20270101090020_e404_trava_verba_pa_orcamento.sql (pg_get_functiondef antes da aplicacao).
-- Remove a sobrecarga de pa_verba_estado_para_orcamento criada pela trava.
\set ON_ERROR_STOP on
BEGIN;

-- funcao 1: validacao do desconto real (corpo original)
CREATE OR REPLACE FUNCTION public.validate_quote_real_discount()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  -- Mesmo valor de DEFAULT_LIMIT em src/pages/admin/SellerDiscountLimitsAdminPage.tsx.
  c_default_limit constant numeric := 5;
  v_markup numeric := COALESCE(NEW.negotiation_markup_percent, 0);
  v_apparent_pct numeric := COALESCE(NEW.discount_percent, 0);
  v_presented numeric := COALESCE(NEW.subtotal, 0);
  v_discount numeric;
  v_real_sub numeric;
  v_final numeric;
  v_real_pct numeric;
  v_max_allowed numeric;
  v_is_admin boolean;
BEGIN
  v_real_sub := CASE WHEN v_markup > 0
    THEN v_presented / (1 + v_markup / 100)
    ELSE v_presented
  END;
  v_discount := GREATEST(
    COALESCE(NEW.discount_amount, 0),
    ROUND(v_presented * v_apparent_pct / 100, 2)
  );
  v_final := v_presented - v_discount;
  v_real_pct := CASE WHEN v_real_sub > 0
    THEN ROUND(((v_real_sub - v_final) / v_real_sub) * 100, 2)
    ELSE 0
  END;

  NEW.real_subtotal := ROUND(v_real_sub, 2);
  NEW.real_discount_percent := v_real_pct;

  -- E404: a gravação direta (fora das RPCs de governança, que cercam a escrita
  -- com app.quote_governance_write=true) não pode alterar desconto ou status de
  -- orçamento enviado. As alçadas e a aprovação vigente continuam sendo
  -- conferidas abaixo para qualquer ator.
  IF TG_OP = 'UPDATE'
     AND current_setting('app.quote_governance_write', true) IS DISTINCT FROM 'true'
     AND current_user NOT IN ('postgres', 'supabase_admin', 'supabase_storage_admin', 'service_role')
     AND auth.uid() IS NOT NULL THEN
    IF OLD.status::text NOT IN ('draft', 'revision')
       AND (NEW.discount_percent IS DISTINCT FROM OLD.discount_percent
            OR NEW.discount_amount IS DISTINCT FROM OLD.discount_amount
            OR NEW.negotiation_markup_percent IS DISTINCT FROM OLD.negotiation_markup_percent) THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'Os descontos de um orçamento já enviado não podem ser alterados por gravação direta.';
    END IF;
    IF OLD.status::text NOT IN ('draft', 'revision', 'rejected', 'rejected_singular', 'expired')
       AND NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'A mudança de status deste orçamento exige as funções próprias do fluxo.';
    END IF;
  END IF;
  -- Rascunhos podem conter uma proposta acima da alçada para que o vendedor
  -- consiga corrigir uma recusa. A regra é exigida quando o orçamento avança
  -- ou é decidido — inclusive no fluxo da Singular e na conversão em pedido.
  IF current_setting('app.quote_discount_approval_commit', true) IS DISTINCT FROM 'true'
     AND NEW.status IN ('pending', 'sent', 'approved', 'pending_singular_approval', 'approved_singular', 'converted')
     AND NEW.seller_id IS NOT NULL
     AND v_real_pct > 0 THEN
    SELECT EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = NEW.seller_id AND role = 'admin'
    ) INTO v_is_admin;

    IF NOT v_is_admin THEN
      SELECT max_discount_percent INTO v_max_allowed
      FROM public.seller_discount_limits
      WHERE user_id = NEW.seller_id;

      v_max_allowed := COALESCE(v_max_allowed, c_default_limit);

      IF v_real_pct > v_max_allowed
         AND NOT EXISTS (
           SELECT 1
           FROM public.discount_approval_requests dar
           WHERE dar.quote_id = NEW.id
             AND dar.status = 'approved'
             AND dar.requested_real_discount_percent = v_real_pct
             AND TG_OP = 'UPDATE'
             AND dar.approved_quote_row_version = OLD.row_version
         ) THEN
        RAISE EXCEPTION USING
          ERRCODE = 'check_violation',
          MESSAGE = format(
            'Desconto real (%s%%) excede o limite do vendedor e não possui aprovação vigente.',
            to_char(v_real_pct, 'FM9990.00')
          );
        END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

-- funcao 2: alcada do PA (corpo original)
CREATE OR REPLACE FUNCTION public.quote_respects_pa_alcada()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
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

-- funcao 3: verba mensal do PA (corpo original)
CREATE OR REPLACE FUNCTION public.pa_verba_estado_para_orcamento(p_pa_id uuid, p_competencia timestamp with time zone, p_quote_id uuid)
 RETURNS TABLE(configurada boolean, limite_alcada numeric, planejada numeric, disponivel numeric, em_voo numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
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

-- Remove a sobrecarga criada pela trava da verba (se ainda existir).
DROP FUNCTION IF EXISTS public.pa_verba_estado_para_orcamento(uuid, timestamptz, uuid, boolean);

-- Permissões, volatilidade e proprietário das funções originais.
REVOKE ALL ON FUNCTION public.pa_verba_estado_para_orcamento(uuid, timestamptz, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pa_verba_estado_para_orcamento(uuid, timestamptz, uuid) TO service_role, authenticated;
ALTER FUNCTION public.pa_verba_estado_para_orcamento(uuid, timestamptz, uuid) SECURITY INVOKER;
ALTER FUNCTION public.pa_verba_estado_para_orcamento(uuid, timestamptz, uuid) STABLE;

REVOKE ALL ON FUNCTION public.quote_respects_pa_alcada() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.quote_respects_pa_alcada() TO service_role;
ALTER FUNCTION public.quote_respects_pa_alcada() SECURITY INVOKER;
ALTER FUNCTION public.quote_respects_pa_alcada() SET search_path TO 'pg_catalog', 'public';

REVOKE ALL ON FUNCTION public.validate_quote_real_discount() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_quote_real_discount() TO service_role;
ALTER FUNCTION public.validate_quote_real_discount() SECURITY DEFINER;

COMMIT;
