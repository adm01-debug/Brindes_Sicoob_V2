-- PLB-19 / SIC-071: competência de marca separada da alçada financeira.
--
-- Hoje `decide_sicoob_order_artwork` usa `assert_sicoob_approval_actor`, a
-- mesma alçada que aprova o gasto do pedido. Quem aprova o orçamento também
-- decide a arte da marca, sem o crivo do marketing (indício em
-- docs/execucao/lacunas-funcionalidades-2026-10-11, PLB-19/SIC-071).
--
-- Esta migration cria um papel de competência de marca por cooperativa
-- (com delegação reaproveitando o mecanismo já existente de
-- sicoob_approval_delegations), desacopla a decisão de arte da alçada
-- financeira e expõe a fila de artes pendentes por competência.

CREATE TABLE public.sicoob_brand_competences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  cooperative_id uuid REFERENCES public.cooperativas(id) ON DELETE CASCADE,
  granted_by uuid NOT NULL REFERENCES auth.users(id),
  granted_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revoked_by uuid REFERENCES auth.users(id),
  revocation_reason text,
  CONSTRAINT sicoob_brand_competence_revocation_complete CHECK (
    (revoked_at IS NULL AND revoked_by IS NULL AND revocation_reason IS NULL)
    OR (
      revoked_at IS NOT NULL
      AND revoked_by IS NOT NULL
      AND length(btrim(revocation_reason)) >= 10
    )
  )
);

COMMENT ON TABLE public.sicoob_brand_competences IS
  'Quem detém a competência de marca (marketing) por cooperativa. NULL em cooperative_id = competência global (ex.: marketing central). Escrita só via RPC grant/revoke_sicoob_brand_competence.';

CREATE UNIQUE INDEX ux_sicoob_brand_competence_active
  ON public.sicoob_brand_competences(user_id, cooperative_id)
  NULLS NOT DISTINCT
  WHERE revoked_at IS NULL;
CREATE INDEX idx_sicoob_brand_competence_cooperative
  ON public.sicoob_brand_competences(cooperative_id)
  WHERE revoked_at IS NULL;

ALTER TABLE public.sicoob_brand_competences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sicoob_brand_competences FROM anon, authenticated;
GRANT SELECT ON public.sicoob_brand_competences TO authenticated;

CREATE POLICY sicoob_brand_competences_read
ON public.sicoob_brand_competences FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR EXISTS (
    SELECT 1 FROM public.user_roles ur
     WHERE ur.user_id = (SELECT auth.uid())
       AND ur.role::text IN ('admin', 'dev', 'supervisor')
  )
);

-- A delegação de competência de marca reaproveita a mesma infraestrutura de
-- delegações de aprovação (escopo, período, revogação formal, auditoria),
-- apenas com uma competência nova ('decide_artwork') que não dá alçada
-- financeira nenhuma: só permite decidir arte, e só se o delegante tiver a
-- competência de marca no momento da decisão.
ALTER TABLE public.sicoob_approval_delegations
  DROP CONSTRAINT sicoob_approval_delegation_competencies;
ALTER TABLE public.sicoob_approval_delegations
  ADD CONSTRAINT sicoob_approval_delegation_competencies CHECK (
    cardinality(competencies) > 0
    AND competencies <@ ARRAY['approve_order', 'reject_order', 'decide_artwork']::text[]
  );

CREATE OR REPLACE FUNCTION public.sicoob_actor_has_brand_competence(
  p_actor_id uuid,
  p_order_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_cooperative_id uuid;
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.user_roles ur
     WHERE ur.user_id = p_actor_id
       AND ur.role::text IN ('admin', 'dev', 'supervisor')
  ) THEN
    RETURN true;
  END IF;

  SELECT cooperative_id INTO v_cooperative_id
    FROM public.sicoob_orders WHERE id = p_order_id;

  IF EXISTS (
    SELECT 1 FROM public.sicoob_brand_competences bc
     WHERE bc.user_id = p_actor_id
       AND bc.revoked_at IS NULL
       AND (bc.cooperative_id IS NULL OR bc.cooperative_id = v_cooperative_id)
  ) THEN
    RETURN true;
  END IF;

  -- Delegação ativa de 'decide_artwork': só vale se o delegante continuar
  -- com a competência de marca agora (a autoridade nunca é copiada).
  RETURN EXISTS (
    SELECT 1 FROM public.sicoob_approval_delegations d
     WHERE d.delegate_id = p_actor_id
       AND d.revoked_at IS NULL
       AND now() BETWEEN d.starts_at AND d.ends_at
       AND 'decide_artwork' = ANY(d.competencies)
       AND d.cooperative_id = v_cooperative_id
       AND EXISTS (
         SELECT 1 FROM public.sicoob_brand_competences bc2
          WHERE bc2.user_id = d.delegator_id
            AND bc2.revoked_at IS NULL
            AND (bc2.cooperative_id IS NULL OR bc2.cooperative_id = v_cooperative_id)
       )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.sicoob_actor_has_brand_competence(uuid, uuid) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.assert_sicoob_brand_actor(
  p_actor_id uuid,
  p_order_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
     WHERE (p.user_id = p_actor_id OR p.id = p_actor_id)
       AND p.is_active IS TRUE
       AND p.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'A decisão de arte exige vínculo ativo com a cooperativa.';
  END IF;

  IF NOT public.sicoob_actor_has_brand_competence(p_actor_id, p_order_id) THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'A decisão de arte exige competência de marca (marketing), separada da alçada financeira.';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.assert_sicoob_brand_actor(uuid, uuid) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.grant_sicoob_brand_competence(
  p_user_id uuid,
  p_cooperative_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_id uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles ur
     WHERE ur.user_id = v_actor
       AND ur.role::text IN ('admin', 'dev', 'supervisor')
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Só a central concede competência de marca.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE (p.user_id = p_user_id OR p.id = p_user_id) AND p.is_active IS TRUE) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Usuário inativo ou inexistente.';
  END IF;

  UPDATE public.sicoob_brand_competences
     SET revoked_at = now(), revoked_by = v_actor, revocation_reason = 'Substituída por nova concessão'
   WHERE user_id = p_user_id
     AND revoked_at IS NULL
     AND cooperative_id IS NOT DISTINCT FROM p_cooperative_id;

  INSERT INTO public.sicoob_brand_competences (user_id, cooperative_id, granted_by)
  VALUES (p_user_id, p_cooperative_id, v_actor)
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.grant_sicoob_brand_competence(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.grant_sicoob_brand_competence(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.revoke_sicoob_brand_competence(
  p_id uuid,
  p_reason text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_actor uuid := auth.uid();
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles ur
     WHERE ur.user_id = v_actor
       AND ur.role::text IN ('admin', 'dev', 'supervisor')
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Só a central revoga competência de marca.';
  END IF;

  IF length(btrim(COALESCE(p_reason, ''))) < 10 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Informe um motivo com ao menos 10 caracteres.';
  END IF;

  UPDATE public.sicoob_brand_competences
     SET revoked_at = now(), revoked_by = v_actor, revocation_reason = trim(p_reason)
   WHERE id = p_id AND revoked_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Competência não encontrada ou já revogada.';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.revoke_sicoob_brand_competence(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.revoke_sicoob_brand_competence(uuid, text) TO authenticated;

-- Fila de artes pendentes, escopada pela competência de marca do ator (a
-- leitura direta da tabela continua liberada para quem já enxerga o pedido,
-- mas a fila do marketing só deve listar o que o ator pode de fato decidir).
CREATE OR REPLACE FUNCTION public.list_sicoob_pending_artworks_for_brand_actor()
RETURNS TABLE (
  artwork_id uuid,
  order_id uuid,
  order_number text,
  cooperative_id uuid,
  cooperative_name text,
  version integer,
  file_path text,
  created_by uuid,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT
    av.id,
    av.order_id,
    o.order_number,
    o.cooperative_id,
    c.nome,
    av.version,
    av.file_path,
    av.created_by,
    av.created_at
  FROM public.sicoob_order_artwork_versions av
  JOIN public.sicoob_orders o ON o.id = av.order_id
  LEFT JOIN public.cooperativas c ON c.id = o.cooperative_id
  WHERE av.is_latest
    AND av.status = 'pending'
    AND public.sicoob_actor_has_brand_competence(auth.uid(), av.order_id)
  ORDER BY av.created_at ASC;
$function$;

REVOKE ALL ON FUNCTION public.list_sicoob_pending_artworks_for_brand_actor() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_sicoob_pending_artworks_for_brand_actor() TO authenticated;

-- A decisão de arte passa a exigir competência de marca, não mais a alçada
-- financeira do pedido. O gatilho que bloqueia produção sem arte aprovada
-- continua valendo: produção exige os DOIS aceites (financeiro no pedido +
-- marca na arte), agora cada um com seu próprio responsável.
CREATE OR REPLACE FUNCTION public.decide_sicoob_order_artwork(
  p_artwork_id uuid,
  p_status text,
  p_feedback text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_artwork public.sicoob_order_artwork_versions%ROWTYPE;
BEGIN
  IF p_status NOT IN ('approved', 'rejected', 'revision') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Decisão de arte inválida.';
  END IF;
  IF p_status <> 'approved' AND length(trim(COALESCE(p_feedback, ''))) < 10 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Informe um feedback com ao menos 10 caracteres.';
  END IF;

  SELECT * INTO v_artwork FROM public.sicoob_order_artwork_versions
   WHERE id = p_artwork_id FOR UPDATE;
  IF NOT FOUND OR NOT v_artwork.is_latest OR v_artwork.status <> 'pending' THEN
    RAISE EXCEPTION USING ERRCODE = '40001', MESSAGE = 'A versão de arte mudou; atualize a página.';
  END IF;

  IF v_artwork.created_by = v_actor_id THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Quem envia a arte não pode decidir sobre ela.';
  END IF;

  PERFORM public.assert_sicoob_brand_actor(v_actor_id, v_artwork.order_id);

  PERFORM set_config('app.sicoob_artwork_operation', 'decide', true);
  UPDATE public.sicoob_order_artwork_versions
     SET status = p_status,
         feedback = NULLIF(trim(p_feedback), ''),
         decided_by = v_actor_id,
         decided_at = now()
   WHERE id = v_artwork.id;
END;
$$;

REVOKE ALL ON FUNCTION public.decide_sicoob_order_artwork(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.decide_sicoob_order_artwork(uuid, text, text) TO authenticated;
