-- EXT-AUD10-09: a competencia (ano/mes) da verba do PA era derivada em UTC.
-- Pedido criado depois das 21h do ultimo dia do mes caia na competencia do mes
-- seguinte (02:00 UTC do dia 1), consumindo verba errada e podendo estourar o teto.
-- Correcao: derivar ano/mes do created_at no fuso America/Sao_Paulo, que e o fuso
-- em que a operacao fecha a competencia (pa_budget_close_competence recebe ano/mes
-- informados pelo financeiro no horario local).
--
-- Funcoes recriadas sem outra mudanca de corpo: pa_budget_id_for_order,
-- pa_budget_apply_state, check_budget_availability, check_order_constraints_trigger,
-- tg_set_order_cost_center, tg_quote_respects_pa_alcada,
-- tg_sicoob_order_budget_after_insert, validate_sicoob_order_budget,
-- prepare_sicoob_order_confirmation, request_sicoob_order_approval,
-- confirm_sicoob_order.
--
-- AT TIME ZONE com nome de zona e STABLE (depende da tzdata): o resultado e o
-- mesmo durante a transacao, como o restante da logica de verba ja pressupoe.

CREATE OR REPLACE FUNCTION public.pa_budget_id_for_order(p_order_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_pa_id UUID;
  v_created TIMESTAMPTZ;
  v_budget UUID;
BEGIN
  SELECT pa_id, created_at INTO v_pa_id, v_created
    FROM public.sicoob_orders WHERE id = p_order_id;

  IF v_pa_id IS NULL THEN
    RETURN NULL;
  END IF;

  -- Chamadas de usuário só resolvem a verba de pedido que ele pode ler.
  IF (SELECT auth.uid()) IS NOT NULL
     AND NOT public.sicoob_current_actor_can_read_order(p_order_id) THEN
    RAISE EXCEPTION 'Sem permissao para consultar a verba do pedido %.', p_order_id;
  END IF;

  SELECT id INTO v_budget
    FROM public.pa_budgets
   WHERE pa_id = v_pa_id
     AND ano = EXTRACT(YEAR FROM (v_created AT TIME ZONE 'America/Sao_Paulo'))::INT
     AND mes = EXTRACT(MONTH FROM (v_created AT TIME ZONE 'America/Sao_Paulo'))::INT
   LIMIT 1;

  RETURN v_budget;
END;
$function$;


CREATE OR REPLACE FUNCTION public.pa_budget_apply_state(p_order_id uuid, p_total numeric, p_cost_center_id uuid, p_para_estado text, p_motivo text DEFAULT NULL::text, p_pa_id uuid DEFAULT NULL::uuid, p_created_at timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS pa_budgets
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_budget_id UUID;
  v_budget public.pa_budgets%ROWTYPE;
  v_total NUMERIC(14,2);
  v_cc UUID;
  v_pa_id UUID;
  v_created TIMESTAMPTZ;
  v_atual TEXT;
  v_atual_valor NUMERIC(14,2);
  v_pendente NUMERIC(14,2);
BEGIN
  IF p_para_estado NOT IN ('reservado', 'comprometido', 'consumido', 'liberado') THEN
    RAISE EXCEPTION 'Estado de verba inválido: %', p_para_estado;
  END IF;

  v_pa_id := p_pa_id;
  v_created := p_created_at;

  IF v_pa_id IS NULL OR v_created IS NULL THEN
    SELECT pa_id, created_at INTO v_pa_id, v_created
      FROM public.sicoob_orders WHERE id = p_order_id;
  END IF;

  IF v_pa_id IS NULL OR v_created IS NULL THEN
    RAISE EXCEPTION 'Pedido % inexistente ou sem PA.', p_order_id;
  END IF;

  SELECT id INTO v_budget_id
    FROM public.pa_budgets
   WHERE pa_id = v_pa_id
     AND ano = EXTRACT(YEAR FROM (v_created AT TIME ZONE 'America/Sao_Paulo'))::INT
     AND mes = EXTRACT(MONTH FROM (v_created AT TIME ZONE 'America/Sao_Paulo'))::INT
   LIMIT 1;
  IF v_budget_id IS NULL THEN
    RAISE EXCEPTION 'Pedido % não possui verba configurada para a competência.', p_order_id;
  END IF;

  SELECT * INTO v_budget FROM public.pa_budgets WHERE id = v_budget_id FOR UPDATE;
  IF v_budget.fechada_em IS NOT NULL THEN
    RAISE EXCEPTION 'Competência %/% fechada; não é possível movimentar verba.',
      v_budget.mes, v_budget.ano;
  END IF;

  v_total := COALESCE(p_total, 0);
  v_cc := p_cost_center_id;

  -- Posição atual do pedido: saldo líquido do livro e o estado que o ocupa.
  -- `created_at` é constante dentro da transação e `id` é UUID aleatório, então
  -- "pegar o último evento" não é determinístico quando a transição grava
  -- liberação e nova posição juntas. O estado vigente é o único com saldo
  -- não zerado — cada evento muda um estado e a transição zera o anterior.
  SELECT COALESCE(sum(valor), 0) INTO v_atual_valor
    FROM public.pa_budget_entries
   WHERE order_id = p_order_id AND pa_budget_id = v_budget_id;

  SELECT estado INTO v_atual
    FROM (
      SELECT estado, sum(valor) AS saldo
        FROM public.pa_budget_entries
       WHERE order_id = p_order_id AND pa_budget_id = v_budget_id
       GROUP BY estado
      HAVING sum(valor) <> 0
    ) AS posicao
   ORDER BY abs(posicao.saldo) DESC, posicao.estado
   LIMIT 1;

  -- Livro líquido zerado significa pedido fora do ciclo.
  IF COALESCE(v_atual_valor, 0) = 0 THEN
    v_atual := NULL;
  END IF;

  -- Idempotência: mesma posição e mesmo valor não gera evento.
  IF v_atual IS NOT DISTINCT FROM NULLIF(p_para_estado, 'liberado')
     AND COALESCE(v_atual_valor, 0) = (CASE WHEN p_para_estado = 'liberado' THEN 0 ELSE v_total END) THEN
    RETURN v_budget;
  END IF;

  -- Consumo legado com cap: o backfill limitou o lançamento ao histórico
  -- registrado, então o livro pode guardar menos que `total_amount`. Concluir
  -- um pedido já entregue não é gasto novo, e o gatilho bloqueia mudança de
  -- valor em pedido consumido: posição e destino iguais não movimentam nada,
  -- mesmo com valores diferentes. Sem isto, `delivered` -> `completed`
  -- estornava a posição parcial e relançava o total como consumo novo.
  IF p_para_estado = 'consumido' AND v_atual = 'consumido' THEN
    RETURN v_budget;
  END IF;

  -- Pedido legado ja entregue que o backfill nao conseguiu lancar: o consumo
  -- historico do agregado acabou antes do fim da fila, entao este pedido ficou
  -- com livro liquido zero. Ele ja esta contado em `verba_consumida` desde o
  -- backfill; concluir (`delivered` -> `completed`) nao e gasto novo e nao
  -- pode exigir saldo livre nem inflar o consumo outra vez.
  IF p_para_estado = 'consumido'
     AND COALESCE(v_atual_valor, 0) = 0
     AND EXISTS (
       SELECT 1 FROM public.sicoob_orders o
        WHERE o.id = p_order_id
          AND o.status IN ('delivered', 'completed')
     ) THEN
    RETURN v_budget;
  END IF;

  -- Entrar no ciclo (ou consumir direto) exige saldo livre na competência.
  -- A posição atual é liberada no mesmo movimento, então ela volta ao saldo.
  IF p_para_estado <> 'liberado' THEN
    v_pendente := v_budget.verba_planejada
                  - v_budget.verba_reservada
                  - v_budget.verba_comprometida
                  - v_budget.verba_consumida
                  + COALESCE(v_atual_valor, 0);
    IF v_total > v_pendente THEN
      RAISE EXCEPTION
        'Saldo insuficiente na competência %/%: disponível %, solicitado %.',
        v_budget.mes, v_budget.ano, v_pendente, v_total;
    END IF;
  END IF;

  -- Fecha a posição anterior devolvendo exatamente o que ela ocupava. Cada
  -- centro de custo recebe o estorno da sua própria parcela: um unico
  -- lancamento com o valor total deixaria o rateio sem reflexo no livro.
  IF v_atual IS NOT NULL AND COALESCE(v_atual_valor, 0) <> 0 THEN
    INSERT INTO public.pa_budget_entries
      (pa_budget_id, pa_id, competencia_ano, competencia_mes, cost_center_id,
       tipo, estado, valor, order_id, motivo, actor_id)
    SELECT v_budget_id, v_budget.pa_id, v_budget.ano, v_budget.mes, e.cost_center_id,
           CASE WHEN v_atual = 'reservado' THEN 'liberacao' ELSE 'estorno' END,
           v_atual, -sum(e.valor), p_order_id,
           COALESCE(p_motivo, 'Transição de ' || v_atual || ' para ' || p_para_estado),
           (SELECT auth.uid())
      FROM public.pa_budget_entries e
     WHERE e.order_id = p_order_id
       AND e.pa_budget_id = v_budget_id
       AND e.estado = v_atual
     GROUP BY e.cost_center_id
    HAVING sum(e.valor) <> 0;
  END IF;

  -- Abre a nova posição respeitando o rateio por centro de custo. Sem rateio
  -- (ou com rateio que nao fecha o total do pedido) o pedido inteiro vai para
  -- o centro herdado. Sem esta divisao o rateio existiria so na tela: o livro
  -- continuaria debitando tudo em um unico centro.
  IF p_para_estado <> 'liberado' AND v_total <> 0 THEN
    INSERT INTO public.pa_budget_entries
      (pa_budget_id, pa_id, competencia_ano, competencia_mes, cost_center_id,
       tipo, estado, valor, order_id, motivo, actor_id)
    SELECT v_budget_id, v_budget.pa_id, v_budget.ano, v_budget.mes,
           COALESCE(a.cost_center_id, v_cc),
           CASE p_para_estado WHEN 'reservado' THEN 'reserva'
                              WHEN 'comprometido' THEN 'compromisso'
                              ELSE 'consumo' END,
           p_para_estado, a.valor, p_order_id, p_motivo, (SELECT auth.uid())
      FROM (
        SELECT rateio.cost_center_id, rateio.valor
          FROM public.pa_budget_allocations AS rateio
         WHERE rateio.order_id = p_order_id
         UNION ALL
        -- Pedido sem rateio continua lancando o valor inteiro no centro
        -- herdado (pode ser nulo, como antes da divisao por centro).
        SELECT v_cc, v_total
         WHERE NOT EXISTS (
           SELECT 1 FROM public.pa_budget_allocations AS r2
            WHERE r2.order_id = p_order_id
         )
      ) AS a
     WHERE a.valor <> 0;
  END IF;

  SELECT * INTO v_budget FROM public.pa_budgets WHERE id = v_budget_id;
  RETURN v_budget;
END;
$function$;


CREATE OR REPLACE FUNCTION public.check_budget_availability(p_pa_id uuid, p_amount numeric)
 RETURNS TABLE(has_budget boolean, remaining numeric, limit_alcada numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    RETURN QUERY
    SELECT 
        (verba_total - verba_consumida) >= p_amount as has_budget,
        (verba_total - verba_consumida) as remaining,
        limite_alcada
    FROM public.pa_budgets
    WHERE pa_id = p_pa_id 
      AND ano = EXTRACT(YEAR FROM (now() AT TIME ZONE 'America/Sao_Paulo')) 
      AND mes = EXTRACT(MONTH FROM (now() AT TIME ZONE 'America/Sao_Paulo'));
END;
$function$;


CREATE OR REPLACE FUNCTION public.check_order_constraints_trigger()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_verba_total NUMERIC;
    v_verba_consumida NUMERIC;
    v_limite_alcada NUMERIC;
BEGIN
    -- Só validamos quando o pedido muda para um status que consome orçamento ou requer aprovação final
    IF (NEW.status IN ('confirmed', 'waiting_approval')) AND (OLD.status = 'draft' OR OLD.status = 'waiting_approval') THEN
        
        -- Buscar dados de orçamento do PA para o mês/ano atual
        SELECT verba_total, verba_consumida, limite_alcada 
        INTO v_verba_total, v_verba_consumida, v_limite_alcada
        FROM public.pa_budgets
        WHERE pa_id = NEW.pa_id
        AND ano = EXTRACT(YEAR FROM (NEW.created_at AT TIME ZONE 'America/Sao_Paulo'))
        AND mes = EXTRACT(MONTH FROM (NEW.created_at AT TIME ZONE 'America/Sao_Paulo'))
        LIMIT 1;

        -- 1. Validar existência de orçamento
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Orçamento não configurado para o PA % neste período.', NEW.pa_id;
        END IF;

        -- 2. Validar se o valor total do pedido cabe no orçamento restante
        IF NEW.status = 'confirmed' AND (v_verba_consumida + NEW.total_amount) > v_verba_total THEN
            RAISE EXCEPTION 'Saldo de orçamento insuficiente. Disponível: %, Solicitado: %', 
                (v_verba_total - v_verba_consumida), NEW.total_amount;
        END IF;

        -- 3. Validar alçada: se exceder o limite e tentar confirmar sem aprovação, bloqueia
        -- (Pedidos 'confirmed' vindo de 'waiting_approval' com aprovador setado são permitidos)
        IF NEW.status = 'confirmed' AND NEW.total_amount > v_limite_alcada AND NEW.approved_by IS NULL THEN
            RAISE EXCEPTION 'Este pedido excede a alçada de % e requer aprovação formal.', v_limite_alcada;
        END IF;
        
        -- 4. Atualizar verba consumida automaticamente se o pedido for confirmado agora
        IF NEW.status = 'confirmed' AND OLD.status <> 'confirmed' THEN
            UPDATE public.pa_budgets
            SET verba_consumida = verba_consumida + NEW.total_amount,
                updated_at = now()
            WHERE pa_id = NEW.pa_id
            AND ano = EXTRACT(YEAR FROM (NEW.created_at AT TIME ZONE 'America/Sao_Paulo'))
            AND mes = EXTRACT(MONTH FROM (NEW.created_at AT TIME ZONE 'America/Sao_Paulo'));
        END IF;

    END IF;

    RETURN NEW;
END;
$function$;


CREATE OR REPLACE FUNCTION public.tg_set_order_cost_center()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.cost_center_id IS NULL AND NEW.pa_id IS NOT NULL THEN
    SELECT b.cost_center_id INTO NEW.cost_center_id
      FROM public.pa_budgets b
     WHERE b.pa_id = NEW.pa_id
       AND b.ano = EXTRACT(YEAR FROM (COALESCE(NEW.created_at, now()) AT TIME ZONE 'America/Sao_Paulo'))::INT
       AND b.mes = EXTRACT(MONTH FROM (COALESCE(NEW.created_at, now()) AT TIME ZONE 'America/Sao_Paulo'))::INT
     LIMIT 1;
  END IF;
  RETURN NEW;
END;
$function$;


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
$function$;


CREATE OR REPLACE FUNCTION public.tg_sicoob_order_budget_after_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_estado TEXT;
  v_budget public.pa_budgets%ROWTYPE;
BEGIN
  v_estado := public.pa_budget_estado_do_status(NEW.status);
  IF v_estado = 'liberado' THEN
    RETURN NULL;
  END IF;

  IF NEW.pa_id IS NULL OR COALESCE(NEW.total_amount, 0) <= 0 THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = 'Pedido confirmado exige PA e valor total positivo.';
  END IF;

  SELECT * INTO v_budget
    FROM public.pa_budgets
   WHERE pa_id = NEW.pa_id
     AND ano = EXTRACT(YEAR FROM (NEW.created_at AT TIME ZONE 'America/Sao_Paulo'))::integer
     AND mes = EXTRACT(MONTH FROM (NEW.created_at AT TIME ZONE 'America/Sao_Paulo'))::integer
   LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'Orçamento não configurado para o PA no período do pedido.';
  END IF;

  PERFORM public.pa_budget_validate_allocations(
    NEW.id, NEW.total_amount, NEW.status, true);

  PERFORM public.pa_budget_apply_state(
    NEW.id, NEW.total_amount, NEW.cost_center_id, v_estado,
    'Status do pedido: ' || NEW.status,
    NEW.pa_id, NEW.created_at);

  SELECT * INTO v_budget FROM public.pa_budgets WHERE id = v_budget.id;

  UPDATE public.sicoob_orders
     SET audit_remaining_budget = COALESCE(v_budget.verba_total, 0)
       - COALESCE(v_budget.verba_reservada, 0)
       - COALESCE(v_budget.verba_comprometida, 0)
       - COALESCE(v_budget.verba_consumida, 0)
   WHERE id = NEW.id;

  RETURN NULL;
END;
$function$;


CREATE OR REPLACE FUNCTION public.validate_sicoob_order_budget()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_old_estado TEXT;
  v_new_estado TEXT;
  v_budget public.pa_budgets%ROWTYPE;
  v_period_changed BOOLEAN;
  v_total_changed BOOLEAN;
BEGIN
  v_old_estado := public.pa_budget_estado_do_status(OLD.status);
  v_new_estado := public.pa_budget_estado_do_status(NEW.status);
  v_period_changed := NEW.pa_id IS DISTINCT FROM OLD.pa_id
                      OR NEW.created_at IS DISTINCT FROM OLD.created_at;
  v_total_changed  := NEW.total_amount IS DISTINCT FROM OLD.total_amount;

  -- Pedido já entregue/consumido não pode ter escopo financeiro reescrito.
  IF v_old_estado = 'consumido' AND (v_period_changed OR v_total_changed) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = 'Pedido com verba consumida não permite alterar PA, valor ou período.';
  END IF;

  -- Entrar no ciclo exige PA e valor.
  IF v_new_estado <> 'liberado'
     AND (NEW.pa_id IS NULL OR COALESCE(NEW.total_amount, 0) <= 0) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = 'Pedido confirmado exige PA e valor total positivo.';
  END IF;

  -- Mudou o PA/período estando no ciclo: libera a competência antiga antes.
  IF v_period_changed AND v_old_estado <> 'liberado' THEN
    PERFORM public.pa_budget_apply_state(
      NEW.id, OLD.total_amount, OLD.cost_center_id, 'liberado',
      'Pedido trocou de PA ou competência', OLD.pa_id, OLD.created_at);
  END IF;

  IF v_new_estado <> 'liberado' THEN
    SELECT * INTO v_budget
      FROM public.pa_budgets
     WHERE pa_id = NEW.pa_id
       AND ano = EXTRACT(YEAR FROM (NEW.created_at AT TIME ZONE 'America/Sao_Paulo'))::integer
       AND mes = EXTRACT(MONTH FROM (NEW.created_at AT TIME ZONE 'America/Sao_Paulo'))::integer
     LIMIT 1;

    IF NOT FOUND THEN
      RAISE EXCEPTION USING
        ERRCODE = 'P0001',
        MESSAGE = 'Orçamento não configurado para o PA no período do pedido.';
    END IF;

    -- Mudar o total com rateio já fechado exigiria reescrever o rateio na
    -- mesma instrução; por isso a revalidação vem ANTES de mover a posição.
    PERFORM public.pa_budget_validate_allocations(
      NEW.id, NEW.total_amount, NEW.status, true);

    PERFORM public.pa_budget_apply_state(
      NEW.id, NEW.total_amount, NEW.cost_center_id, v_new_estado,
      'Status do pedido: ' || NEW.status,
      NEW.pa_id, NEW.created_at);

    SELECT * INTO v_budget FROM public.pa_budgets WHERE id = v_budget.id;

    NEW.audit_remaining_budget := COALESCE(v_budget.verba_total, 0)
      - COALESCE(v_budget.verba_reservada, 0)
      - COALESCE(v_budget.verba_comprometida, 0)
      - COALESCE(v_budget.verba_consumida, 0);
  ELSIF v_old_estado <> 'liberado' THEN
    PERFORM public.pa_budget_apply_state(
      NEW.id, OLD.total_amount, OLD.cost_center_id, 'liberado',
      'Status do pedido: ' || NEW.status, OLD.pa_id, OLD.created_at);
  ELSIF v_period_changed OR v_total_changed THEN
    -- Pedido ainda fora do ciclo (rascunho): o rateio pode ficar defasado
    -- enquanto o pedido e montado, senao alterar item viraria impasse. A soma
    -- de 100% e cobrada quando o pedido entra na verba (ramo acima).
    PERFORM public.pa_budget_validate_allocations(
      NEW.id, NEW.total_amount, NEW.status, false);
  END IF;

  RETURN NEW;
END;
$function$;


CREATE OR REPLACE FUNCTION public.prepare_sicoob_order_confirmation(p_order_id uuid, p_expected_status text, p_comment text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_actor_id uuid := auth.uid();
  v_order public.sicoob_orders%ROWTYPE;
  v_limit numeric;
  v_policy record;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuário não autenticado.';
  END IF;

  SELECT * INTO v_order
    FROM public.sicoob_orders
   WHERE id = p_order_id
   FOR UPDATE;

  IF NOT FOUND OR v_order.status IS DISTINCT FROM p_expected_status OR v_order.status <> 'pending' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'O pedido mudou ou não está disponível para preparação.';
  END IF;
  IF NOT public.sicoob_actor_can_request_approval(v_actor_id, v_order.id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuário fora do escopo do pedido.';
  END IF;

  SELECT limite_alcada INTO v_limit
    FROM public.pa_budgets
   WHERE pa_id = v_order.pa_id
     AND ano = EXTRACT(YEAR FROM (v_order.created_at AT TIME ZONE 'America/Sao_Paulo'))::integer
     AND mes = EXTRACT(MONTH FROM (v_order.created_at AT TIME ZONE 'America/Sao_Paulo'))::integer;

  IF v_limit IS NULL OR COALESCE(v_order.total_amount, 0) > v_limit THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'O pedido requer solicitação formal de aprovação.';
  END IF;

  SELECT * INTO v_policy FROM public.get_sicoob_order_approval_policy(v_order.id);
  PERFORM set_config('app.sicoob_approval_operation', 'prepare', true);
  PERFORM set_config('app.sicoob_order_status_comment', COALESCE(p_comment, 'Preparado para confirmação dentro da alçada.'), true);

  UPDATE public.sicoob_orders
     SET status = 'waiting_approval',
         approval_policy_id = COALESCE(v_order.approval_policy_id, v_policy.policy_id),
         approval_policy_version = COALESCE(v_order.approval_policy_version, v_policy.policy_version),
         updated_at = now()
   WHERE id = v_order.id;
END;
$function$;


CREATE OR REPLACE FUNCTION public.request_sicoob_order_approval(p_order_id uuid, p_expected_status text, p_reason text, p_threshold numeric, p_is_escalated boolean DEFAULT false)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_actor_id uuid := auth.uid();
  v_order public.sicoob_orders%ROWTYPE;
  v_target_status text := CASE WHEN p_is_escalated THEN 'escalated_to_board' ELSE 'waiting_approval' END;
  v_threshold numeric;
  v_request_id uuid;
  v_comment text;
  v_policy record;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuário não autenticado.';
  END IF;
  IF length(trim(COALESCE(p_reason, ''))) < 10 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Informe uma justificativa com ao menos 10 caracteres.';
  END IF;
  IF (NOT p_is_escalated AND trim(COALESCE(p_expected_status, '')) <> 'pending')
    OR (p_is_escalated AND trim(COALESCE(p_expected_status, '')) <> 'waiting_approval') THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'O status atual não permite esta solicitação de aprovação.';
  END IF;

  SELECT * INTO v_order
    FROM public.sicoob_orders
   WHERE id = p_order_id
   FOR UPDATE;

  IF NOT FOUND OR v_order.status IS DISTINCT FROM trim(p_expected_status) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'O pedido mudou ou não está disponível; atualize a página e tente novamente.';
  END IF;
  IF NOT public.sicoob_actor_can_request_approval(v_actor_id, v_order.id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuário fora do escopo do pedido.';
  END IF;

  SELECT limite_alcada INTO v_threshold
    FROM public.pa_budgets
   WHERE pa_id = v_order.pa_id
     AND ano = EXTRACT(YEAR FROM (v_order.created_at AT TIME ZONE 'America/Sao_Paulo'))::integer
     AND mes = EXTRACT(MONTH FROM (v_order.created_at AT TIME ZONE 'America/Sao_Paulo'))::integer;

  IF v_threshold IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'A alçada do PA não está configurada para o período do pedido.';
  END IF;

  SELECT * INTO v_policy FROM public.get_sicoob_order_approval_policy(v_order.id);
  v_comment := format(
    'Solicitação de aprovação%s: %s',
    CASE WHEN p_is_escalated THEN ' para a Diretoria' ELSE '' END,
    trim(p_reason)
  );
  PERFORM set_config('app.sicoob_approval_operation', CASE WHEN p_is_escalated THEN 'escalate' ELSE 'request' END, true);
  PERFORM set_config('app.sicoob_order_status_comment', v_comment, true);

  IF p_is_escalated THEN
    SELECT id INTO v_request_id
      FROM public.sicoob_approval_requests
     WHERE order_id = v_order.id AND status = 'pending'
     FOR UPDATE;

    IF v_request_id IS NULL THEN
      RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'A escalação exige uma solicitação de aprovação pendente.';
    END IF;

    UPDATE public.sicoob_approval_requests
       SET metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
             'escalated', true,
             'level', 'board',
             'escalation_reason', trim(p_reason),
             'approval_policy_version', v_policy.policy_version,
             'client_threshold', p_threshold,
             'resolved_threshold', v_threshold
           ),
           updated_at = now()
     WHERE id = v_request_id;
  ELSIF EXISTS (
    SELECT 1 FROM public.sicoob_approval_requests
     WHERE order_id = v_order.id AND status = 'pending'
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'O pedido já possui uma solicitação de aprovação pendente.';
  ELSE
    INSERT INTO public.sicoob_approval_requests (
      order_id,
      requester_id,
      request_reason,
      amount_at_request,
      threshold_at_request,
      status,
      metadata
    ) VALUES (
      v_order.id,
      v_actor_id,
      trim(p_reason),
      COALESCE(v_order.total_amount, 0),
      v_threshold,
      'pending',
      jsonb_build_object(
        'escalated', false,
        'level', 'manager',
        'approval_policy_version', v_policy.policy_version,
        'client_threshold', p_threshold,
        'resolved_threshold', v_threshold
      )
    )
    RETURNING id INTO v_request_id;
  END IF;

  UPDATE public.sicoob_orders
     SET status = v_target_status,
         approval_policy_id = COALESCE(v_order.approval_policy_id, v_policy.policy_id),
         approval_policy_version = COALESCE(v_order.approval_policy_version, v_policy.policy_version),
         updated_at = now()
   WHERE id = v_order.id;

  RETURN v_request_id;
END;
$function$;


CREATE OR REPLACE FUNCTION public.confirm_sicoob_order(p_order_id uuid, p_expected_status text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
     AND ano = EXTRACT(YEAR FROM (v_order.created_at AT TIME ZONE 'America/Sao_Paulo'))::integer
     AND mes = EXTRACT(MONTH FROM (v_order.created_at AT TIME ZONE 'America/Sao_Paulo'))::integer;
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
$function$;
