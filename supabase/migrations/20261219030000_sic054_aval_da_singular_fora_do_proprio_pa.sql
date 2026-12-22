-- SIC-054 (residuo): o aval da Singular nao pode ser dado pelo proprio PA.
--
-- A migration 20261218150000 tirou a aprovacao da Singular do navegador: um
-- orcamento de Ponto de Atendimento nao vai mais para 'pending'/'sent' sem a
-- decisao da Singular. Ficou de fora quem pode tomar essa decisao: o ramo que
-- concede 'approved_singular' aceita v_is_manager, e can_manage_quote_scope
-- autoriza manager/supervisor cujo perfil aponta para o MESMO pa_id do
-- orcamento (definicao em producao, ramo "q.pa_id = (SELECT p.pa_id ...)").
-- Resultado medido: a gerencia do PA assinava o aval da Singular e o PA
-- comprava sem aval externo -- o dano que a ficha SIC-054 descreve.
--
-- Esta migration recusa a decisao da Singular quando o ator esta lotado no
-- proprio PA do orcamento. Continuam podendo decidir: comprador_singular e
-- gestor_compras da Singular, manager/supervisor de fora do PA, admin de fora
-- do PA e dev (break-glass). Nada mais muda na funcao.

CREATE OR REPLACE FUNCTION public.assert_quote_transition(p_actor_id uuid, p_quote quotes, p_new_status text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_actor_is_active boolean := public.sicoob_actor_is_active(p_actor_id);
  v_is_seller boolean := v_actor_is_active AND p_quote.seller_id = p_actor_id;
  v_is_manager boolean := public.can_manage_quote_scope(p_actor_id, p_quote.id);
  v_is_singular_buyer boolean;
  v_is_pa_quote boolean := false;
  v_quote_pa_id uuid := p_quote.pa_id;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles AS profile
    WHERE profile.user_id = p_actor_id
      AND profile.cooperativa_id = p_quote.singular_id
      AND profile.is_active IS TRUE
      AND profile.deleted_at IS NULL
      AND (
        public.has_role(p_actor_id, 'comprador_singular'::public.app_role)
        OR public.has_role(p_actor_id, 'gestor_compras'::public.app_role)
      )
  ) INTO v_is_singular_buyer;

  -- SIC-054: orcamento de Ponto de Atendimento (PA/PAC) e identificado pelo
  -- vinculo gravado no proprio orcamento ou pelo perfil do vendedor. Sem isto a
  -- aprovacao da Singular valia apenas no navegador.
  v_is_pa_quote := p_quote.pa_id IS NOT NULL
    OR EXISTS (
      SELECT 1
      FROM public.profiles AS seller
      WHERE seller.user_id = p_quote.seller_id
        AND seller.is_active IS TRUE
        AND seller.deleted_at IS NULL
        AND seller.pa_id IS NOT NULL
    )
    OR public.has_role(p_quote.seller_id, 'gerente_pa'::public.app_role)
    OR public.has_role(p_quote.seller_id, 'comprador_pac'::public.app_role);

  -- Orcamento antigo pode ter nascido sem o vinculo gravado (o gatilho
  -- trg_quote_inherit_seller_scope so passou a herda-lo em 18/12/2026).
  IF v_quote_pa_id IS NULL THEN
    SELECT seller.pa_id INTO v_quote_pa_id
    FROM public.profiles AS seller
    WHERE seller.user_id = p_quote.seller_id
      AND seller.is_active IS TRUE
      AND seller.deleted_at IS NULL;
  END IF;

  IF p_quote.deleted_at IS NOT NULL
     OR COALESCE(p_quote.is_latest_version, true) IS NOT TRUE THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'O orçamento não está disponível para transição.';
  END IF;

  IF p_quote.status::text = p_new_status THEN
    RETURN;
  END IF;

  IF v_is_seller AND (
    p_quote.status::text IN ('draft', 'revision', 'rejected', 'rejected_singular', 'expired')
      AND p_new_status = 'draft'
  ) THEN
    RETURN;
  END IF;

  IF v_is_seller
     AND p_quote.status::text = 'draft'
     AND p_new_status = 'pending_singular_approval' THEN
    RETURN;
  END IF;

  -- SIC-054: o orcamento de PA so chega ao cliente depois da decisao da
  -- Singular. O envio posterior usa o status approved_singular como prova.
  IF v_is_seller AND v_is_pa_quote AND p_new_status IN ('pending', 'sent') THEN
    IF p_quote.status::text = 'approved_singular' AND p_new_status = 'sent' THEN
      RETURN;
    END IF;
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'Orçamento de Ponto de Atendimento exige a aprovação da Singular antes do envio ao cliente.';
  END IF;

  IF v_is_seller AND NOT v_is_pa_quote AND (
    (p_quote.status::text = 'draft' AND p_new_status IN ('pending', 'sent'))
    OR (p_quote.status::text = 'pending' AND p_new_status = 'sent')
  ) THEN
    RETURN;
  END IF;

  IF v_is_manager
     AND p_new_status = 'rejected'
     AND p_quote.status::text IN ('pending', 'sent') THEN
    RETURN;
  END IF;

  IF (v_is_singular_buyer OR v_is_manager)
     AND p_quote.status::text = 'pending_singular_approval'
     AND p_new_status IN ('approved_singular', 'rejected_singular') THEN
    -- SIC-054 (residuo): can_manage_quote_scope tambem autoriza manager e
    -- supervisor lotados no proprio PA do orcamento (ramo q.pa_id). Sem a
    -- recusa abaixo a gerencia do PA assina o aval da Singular e o PA volta
    -- a comprar sozinho, que e o dano descrito na ficha. dev continua sendo
    -- break-glass operacional; admin e supervisor, nao.
    IF v_is_pa_quote
       AND v_quote_pa_id IS NOT NULL
       AND NOT public.has_role(p_actor_id, 'dev'::public.app_role)
       AND EXISTS (
         SELECT 1
         FROM public.profiles AS decisor
         WHERE decisor.user_id = p_actor_id
           AND decisor.pa_id = v_quote_pa_id
       ) THEN
      RAISE EXCEPTION USING
        ERRCODE = '42501',
        MESSAGE = 'A decisão da Singular não pode partir de quem está lotado no próprio Ponto de Atendimento do orçamento.';
    END IF;
    RETURN;
  END IF;

  RAISE EXCEPTION USING
    ERRCODE = '42501',
    MESSAGE = 'A transição de status não é permitida para este ator e orçamento.';
END;
$function$;
