-- Republicacao de 20261207230000_fe092_teto_alcada_superior.sql.
-- Faltava virgula entre MESSAGE e HINT no RAISE EXCEPTION de confirm_sicoob_order: 42601 na criacao da funcao
-- (reproduzido em Postgres 16 descartavel no preflight de 09/12/2026), o que abortaria o apply atomico inteiro.
-- Migration mesclada e imutavel: a original sai da allowlist e esta versao entra no mesmo lugar.

-- FE-092 — Teto de alcada superior aplicado no fluxo do pedido.
--
-- Sintoma (lacuna FE-092): `cooperativas.alcada_superior_threshold` e editavel
-- na tela de Singulares, mas nenhum caminho do banco a aplica no pedido. A
-- funcao `determine_sicoob_order_flow_status()` existe no repositorio desde
-- 20260504153856 e nunca foi ligada a trigger (pg_trigger = 0 linhas em
-- producao). Resultado pratico: pedido acima do teto da Diretoria entra em
-- `pending` e `confirm_sicoob_order()` o confirma direto, porque ela so olha
-- `pa_budgets.limite_alcada` (alcada do PA), nunca o teto da cooperativa.
--
-- Correcao: a checagem entra no ponto unico usado pelo pedido em `pending` e
-- em `waiting_approval`. Acima do teto, o pedido nao pode ser confirmado
-- dentro da alcada: vira `escalated_to_board` com solicitacao de aprovacao
-- formal (registrada no historico) e a operacao e recusada com mensagem clara,
-- forçando o gestor a decidir na instancia de Diretoria.
--
-- Configuravel: `cooperativas.alcada_superior_threshold`. NULL ou 0 desliga a
-- regra (mantem o comportamento anterior).

CREATE OR REPLACE FUNCTION public.sicoob_order_exceeds_board_ceiling(p_order public.sicoob_orders)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT COALESCE(
    (
      SELECT c.alcada_superior_threshold > 0
         AND p_order.total_amount > c.alcada_superior_threshold
        FROM public.cooperativas c
       WHERE c.id = p_order.cooperative_id
    ),
    false
  );
$$;

-- So as funcoes SECURITY DEFINER da propria cadeia a usam; fechada ao navegador
-- para nao permitir descobrir o teto de outra cooperativa por tentativa.
REVOKE ALL ON FUNCTION public.sicoob_order_exceeds_board_ceiling(public.sicoob_orders) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sicoob_order_exceeds_board_ceiling(public.sicoob_orders) TO service_role;

COMMENT ON FUNCTION public.sicoob_order_exceeds_board_ceiling(public.sicoob_orders) IS
  'FE-092: true quando o pedido supera cooperativas.alcada_superior_threshold (decisao da Diretoria).';
-- Envio automatico do pedido acima do teto para a Diretoria.
-- Substitui o gatilho que nunca chegou a producao e cobre os dois estados:
--   * `pending` -> `waiting_approval` com solicitacao aberta (nivel PA) e, em
--     seguida, a propria escalacao para a Diretoria.
--   * `waiting_approval` existente sem escalacao -> marcada como Diretoria.
CREATE OR REPLACE FUNCTION public.escalate_sicoob_order_above_board_ceiling(
  p_order_id uuid,
  p_expected_status text,
  p_reason text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_order public.sicoob_orders%ROWTYPE;
  v_reason text;
  v_request_id uuid;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuário não autenticado.';
  END IF;

  SELECT * INTO v_order
    FROM public.sicoob_orders
   WHERE id = p_order_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Pedido não encontrado.';
  END IF;
  IF v_order.status IS DISTINCT FROM p_expected_status THEN
    RAISE EXCEPTION USING ERRCODE = '40001', MESSAGE = 'O pedido mudou; atualize a página antes de continuar.';
  END IF;
  IF NOT public.sicoob_order_exceeds_board_ceiling(v_order) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'O pedido está dentro do teto da cooperativa.';
  END IF;
  IF NOT public.sicoob_actor_can_request_approval(v_actor_id, v_order.id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuário fora do escopo do pedido.';
  END IF;

  v_reason := COALESCE(
    NULLIF(trim(COALESCE(p_reason, '')), ''),
    'Envio automático: valor acima do teto da Diretoria.'
  );
  IF length(v_reason) < 10 THEN
    v_reason := 'Envio automatico para a Diretoria por teto de alcada.';
  END IF;

  -- Fluxo oficial, sem UPDATE direto de status (o guard de transicao exige a
  -- operacao 'request'): pending abre a solicitacao de nivel PA e passa a
  -- waiting_approval; em seguida a escalacao leva a solicitacao a Diretoria.
  IF v_order.status = 'pending' THEN
    v_request_id := public.request_sicoob_order_approval(
      v_order.id, 'pending', v_reason, 0, false
    );
  ELSE
    SELECT id INTO v_request_id
      FROM public.sicoob_approval_requests
     WHERE order_id = v_order.id
       AND status = 'pending'
     ORDER BY created_at DESC
     LIMIT 1
     FOR UPDATE;
    IF v_request_id IS NULL THEN
      RAISE EXCEPTION USING ERRCODE = '23514',
        MESSAGE = 'Pedido em aprovação sem solicitação pendente para escalar.';
    END IF;
  END IF;

  PERFORM public.request_sicoob_order_approval(
    v_order.id, 'waiting_approval', v_reason, 0, true
  );

  RETURN v_request_id;
END;
$$;

REVOKE ALL ON FUNCTION public.escalate_sicoob_order_above_board_ceiling(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.escalate_sicoob_order_above_board_ceiling(uuid, text, text) TO authenticated;

COMMENT ON FUNCTION public.escalate_sicoob_order_above_board_ceiling(uuid, text, text) IS
  'FE-092: envia pedido acima de cooperativas.alcada_superior_threshold para a Diretoria (status escalated_to_board).';
-- Fecha o caminho que confirmava pedido acima do teto da Diretoria.
-- Mantem integralmente a funcao de 20260912120000; a unica diferenca e a
-- guarda do teto, antes da confirmacao dentro da alcada.
CREATE OR REPLACE FUNCTION public.confirm_sicoob_order(
  p_order_id uuid,
  p_expected_status text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_order public.sicoob_orders%ROWTYPE;
  v_limit numeric;
  v_policy record;
  v_initial_status text;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Autenticação necessária.';
  END IF;

  SELECT * INTO v_order FROM public.sicoob_orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Pedido não encontrado.';
  END IF;
  IF v_order.status IS DISTINCT FROM p_expected_status
     OR v_order.status NOT IN ('pending', 'waiting_approval') THEN
    RAISE EXCEPTION USING ERRCODE = '40001', MESSAGE = 'O pedido mudou; atualize a página antes de confirmar.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.sicoob_approval_requests WHERE order_id = v_order.id AND status = 'pending') THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'O pedido possui solicitação de aprovação pendente.';
  END IF;

  PERFORM public.assert_sicoob_approval_actor(v_actor_id, v_order.id, NULL, false);

  -- FE-092: acima do teto da cooperativa a decisao e da Diretoria.
  IF public.sicoob_order_exceeds_board_ceiling(v_order) THEN
    RAISE EXCEPTION USING ERRCODE = '23514',
      MESSAGE = 'Pedido acima do teto da Diretoria: envie para aprovação da alçada superior.',
      HINT = 'Use escalate_sicoob_order_above_board_ceiling(p_order_id, p_expected_status).';
  END IF;

  SELECT limite_alcada INTO v_limit
    FROM public.pa_budgets
   WHERE pa_id = v_order.pa_id
     AND ano = EXTRACT(YEAR FROM v_order.created_at)::integer
     AND mes = EXTRACT(MONTH FROM v_order.created_at)::integer;
  IF v_limit IS NULL OR v_order.total_amount > v_limit THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'O pedido requer solicitação formal de aprovação.';
  END IF;

  SELECT * INTO v_policy FROM public.get_sicoob_order_approval_policy(v_order.id);
  v_initial_status := v_order.status;

  IF v_order.status = 'pending' THEN
    PERFORM set_config('app.sicoob_approval_operation', 'prepare', true);
    PERFORM set_config('app.sicoob_order_status_comment', 'Preparado para confirmação dentro da alçada.', true);
    UPDATE public.sicoob_orders
       SET status = 'waiting_approval',
           approval_policy_id = COALESCE(v_order.approval_policy_id, v_policy.policy_id),
           approval_policy_version = COALESCE(v_order.approval_policy_version, v_policy.policy_version),
           updated_at = now()
     WHERE id = v_order.id;
  END IF;

  PERFORM set_config('app.sicoob_approval_operation', 'confirm', true);
  PERFORM set_config('app.sicoob_order_status_comment', 'Confirmado dentro da alçada.', true);
  UPDATE public.sicoob_orders
     SET status = 'confirmed',
         approved_by = v_actor_id,
         approved_at = now(),
         approval_policy_id = COALESCE(v_order.approval_policy_id, v_policy.policy_id),
         approval_policy_version = COALESCE(v_order.approval_policy_version, v_policy.policy_version),
         updated_at = now()
   WHERE id = v_order.id;

  INSERT INTO public.sicoob_manager_audit (manager_id, order_id, action, details)
  VALUES (v_actor_id, v_order.id, 'confirm_within_limit', jsonb_build_object('previous_status', v_initial_status, 'policy_version', v_policy.policy_version));
END;
$$;
