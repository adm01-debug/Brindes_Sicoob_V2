-- SIC-054: a aprovacao da Singular deixa de ser imposta apenas pelo navegador.
--
-- O orcamento de Ponto de Atendimento (PA/PAC) nao pode ir para 'pending' nem
-- 'sent' antes da decisao da Singular; o servidor recusa a transicao em
-- assert_quote_transition, por onde passa todo caminho de status
-- (bulk_update_quote_status_atomic). Depois de 'approved_singular' o vendedor
-- segue podendo enviar ao cliente.
--
-- O vinculo do orcamento com o PA e com a Singular nunca foi gravado: as colunas
-- quotes.pa_id/quotes.singular_id nasciam nulas, o que deixava a fila de
-- consolidacao e a notificacao do PAC sem destinatario. O gatilho abaixo herda
-- esse escopo do perfil do vendedor no INSERT, sem tocar no caminho de escrita.

CREATE OR REPLACE FUNCTION public.tg_quote_inherit_seller_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_profile public.profiles%ROWTYPE;
BEGIN
  IF NEW.pa_id IS NOT NULL AND NEW.singular_id IS NOT NULL THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles AS profile
  WHERE profile.user_id = NEW.seller_id
    AND profile.is_active IS TRUE
    AND profile.deleted_at IS NULL;

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  NEW.pa_id := COALESCE(NEW.pa_id, v_profile.pa_id);
  NEW.singular_id := COALESCE(NEW.singular_id, v_profile.singular_id);
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.tg_quote_inherit_seller_scope() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_quote_inherit_seller_scope ON public.quotes;
CREATE TRIGGER trg_quote_inherit_seller_scope
BEFORE INSERT ON public.quotes
FOR EACH ROW
EXECUTE FUNCTION public.tg_quote_inherit_seller_scope();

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
    RETURN;
  END IF;

  RAISE EXCEPTION USING
    ERRCODE = '42501',
    MESSAGE = 'A transição de status não é permitida para este ator e orçamento.';
END;
$function$;
