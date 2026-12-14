-- PLB-18 (lado producao): prova tecnica ligada ao item do PEDIDO.
--
-- O PLB-18 da proposta ja foi entregue em 20261212230000 (PR #894), que liga a
-- arte a `quote_item_id` com `spec_snapshot` e fluxo de aprovacao. O fluxo de
-- piloto de producao do pedido Sicoob ficou de fora: `sicoob_order_artwork_versions`
-- sempre apontou para o pedido inteiro, sem item, sem especificacao e sem
-- comparacao. Esta migration fecha esse lado do mesmo furo.
--
-- A arte continua podendo cobrir o pedido inteiro (`sicoob_order_item_id` NULL),
-- que e o fluxo atual: um arquivo cobre todos os itens. Quando o envio aponta um
-- item, a versao congela a especificacao daquele item no momento do envio e
-- passa a ter versao vigente propria. A especificacao ja existe no pedido
-- (`sicoob_order_items.personalization_snapshot`); o que faltava era a versao de
-- arte apontar para o item, congelar a especificacao e poder ser comparada.

ALTER TABLE public.sicoob_order_artwork_versions
  ADD COLUMN IF NOT EXISTS sicoob_order_item_id uuid,
  ADD COLUMN IF NOT EXISTS personalization_snapshot jsonb,
  ADD COLUMN IF NOT EXISTS mockup_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.sicoob_order_artwork_versions'::regclass
       AND conname = 'sicoob_order_artwork_versions_item_fkey'
  ) THEN
    ALTER TABLE public.sicoob_order_artwork_versions
      ADD CONSTRAINT sicoob_order_artwork_versions_item_fkey
      FOREIGN KEY (sicoob_order_item_id) REFERENCES public.sicoob_order_items(id) ON DELETE RESTRICT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.sicoob_order_artwork_versions'::regclass
       AND conname = 'sicoob_order_artwork_versions_mockup_fkey'
  ) THEN
    ALTER TABLE public.sicoob_order_artwork_versions
      ADD CONSTRAINT sicoob_order_artwork_versions_mockup_fkey
      FOREIGN KEY (mockup_id) REFERENCES public.generated_mockups(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.sicoob_order_artwork_versions'::regclass
       AND conname = 'sicoob_order_artwork_versions_spec_snapshot_check'
  ) THEN
    ALTER TABLE public.sicoob_order_artwork_versions
      ADD CONSTRAINT sicoob_order_artwork_versions_spec_snapshot_check
      CHECK (
        personalization_snapshot IS NULL
        OR jsonb_typeof(personalization_snapshot) IN ('object', 'array')
      );
  END IF;

  -- Arte por item sem especificacao congelada nao prova nada: exatamente o furo
  -- que o PLB-18 descreve.
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.sicoob_order_artwork_versions'::regclass
       AND conname = 'sicoob_order_artwork_versions_item_snapshot_check'
  ) THEN
    ALTER TABLE public.sicoob_order_artwork_versions
      ADD CONSTRAINT sicoob_order_artwork_versions_item_snapshot_check
      CHECK (sicoob_order_item_id IS NULL OR personalization_snapshot IS NOT NULL);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_sicoob_order_artwork_item
  ON public.sicoob_order_artwork_versions (sicoob_order_item_id, version DESC);
CREATE INDEX IF NOT EXISTS idx_fk_sicoob_order_artwork_versions_mockup_fkey
  ON public.sicoob_order_artwork_versions (mockup_id);

-- Os dois triggers foram criados em 20260912180000_sicoob_finance_artwork.sql.
-- Esta migration substitui as duas funcoes; recria os triggers para garantir que
-- continuam ligados caso alguma execucao anterior tenha ficado sem eles.
DROP TRIGGER IF EXISTS tr_protect_sicoob_order_artwork_version ON public.sicoob_order_artwork_versions;
DROP TRIGGER IF EXISTS tr_require_sicoob_artwork_before_production ON public.sicoob_orders;

-- Antes: uma unica versao vigente por pedido. Agora: uma por escopo
-- (pedido inteiro ou um item especifico do pedido).
DROP INDEX IF EXISTS public.ux_sicoob_order_artwork_latest;
CREATE UNIQUE INDEX IF NOT EXISTS ux_sicoob_order_artwork_latest_scope
  ON public.sicoob_order_artwork_versions (order_id, COALESCE(sicoob_order_item_id, order_id))
  WHERE is_latest;

DROP FUNCTION IF EXISTS public.create_sicoob_order_artwork_version(uuid, uuid, text, text, jsonb);

CREATE OR REPLACE FUNCTION public.create_sicoob_order_artwork_version(
  p_actor_id uuid,
  p_order_id uuid,
  p_file_path text,
  p_file_sha256 text,
  p_identity_snapshot jsonb,
  p_item_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_artwork_id uuid;
  v_existing public.sicoob_order_artwork_versions%ROWTYPE;
  v_version integer;
  v_order_status text;
  v_item_snapshot jsonb;
BEGIN
  IF auth.jwt() ->> 'role' IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'O registro da arte exige o verificador interno.';
  END IF;
  IF p_actor_id IS NULL OR NOT public.sicoob_actor_can_manage_fulfillment(p_actor_id, p_order_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Você não pode enviar arte para este pedido.';
  END IF;
  IF p_file_path NOT LIKE p_order_id::text || '/artwork/%'
     OR p_file_sha256 !~ '^[0-9a-f]{64}$'
     OR jsonb_typeof(p_identity_snapshot) IS DISTINCT FROM 'object'
     OR p_identity_snapshot ->> 'bucket' IS DISTINCT FROM 'sicoob-order-documents'
     OR p_identity_snapshot ->> 'path' IS DISTINCT FROM p_file_path
     OR p_identity_snapshot ->> 'sha256' IS DISTINCT FROM p_file_sha256
     OR p_identity_snapshot ->> 'verifier' IS DISTINCT FROM 'sicoob-artwork-register'
     OR COALESCE(p_identity_snapshot ->> 'byte_size', '') !~ '^[1-9][0-9]*$'
     OR COALESCE(p_identity_snapshot ->> 'verified_at', '') = '' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Arquivo, hash ou fotografia de identidade inválidos.';
  END IF;

  IF p_item_id IS NOT NULL THEN
    SELECT COALESCE(personalization_snapshot, '{}'::jsonb)
      INTO v_item_snapshot
      FROM public.sicoob_order_items
     WHERE id = p_item_id AND order_id = p_order_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'O item da arte não pertence a este pedido.';
    END IF;
  END IF;

  -- O numero da versao e do pedido: o lock tambem e do pedido, para que dois
  -- itens enviados ao mesmo tempo nao disputem o mesmo numero.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_order_id::text || ':artwork', 0));
  SELECT * INTO v_existing
    FROM public.sicoob_order_artwork_versions
   WHERE order_id = p_order_id AND file_path = p_file_path
   FOR UPDATE;
  IF FOUND THEN
    IF v_existing.file_sha256 IS DISTINCT FROM p_file_sha256
       OR v_existing.created_by IS DISTINCT FROM p_actor_id THEN
      RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'O caminho da arte já foi registrado com outra identidade.';
    END IF;
    IF v_existing.sicoob_order_item_id IS DISTINCT FROM p_item_id THEN
      RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'O caminho da arte já foi registrado para outro item.';
    END IF;
    RETURN v_existing.id;
  END IF;

  SELECT status INTO v_order_status FROM public.sicoob_orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Pedido não encontrado.'; END IF;
  IF v_order_status NOT IN ('draft', 'pending', 'waiting_approval', 'escalated_to_board', 'confirmed') THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'A arte não pode ser substituída após o início da produção ou logística.';
  END IF;
  SELECT COALESCE(max(version), 0) + 1 INTO v_version
    FROM public.sicoob_order_artwork_versions WHERE order_id = p_order_id;
  PERFORM set_config('app.sicoob_artwork_operation', 'version', true);
  UPDATE public.sicoob_order_artwork_versions SET is_latest = false
   WHERE order_id = p_order_id AND is_latest
     AND COALESCE(sicoob_order_item_id, order_id) = COALESCE(p_item_id, p_order_id);
  -- set_config com escopo de transacao continua valendo para o resto da
  -- transacao do chamador; sem a limpeza, uma chamada seguida desta RPC poderia
  -- trocar a arte vigente sem passar por `is_latest`.
  PERFORM set_config('app.sicoob_artwork_operation', '', true);

  INSERT INTO public.sicoob_order_artwork_versions (
    order_id, version, file_path, file_sha256, identity_snapshot,
    sicoob_order_item_id, personalization_snapshot, created_by
  ) VALUES (
    p_order_id, v_version, p_file_path, p_file_sha256, p_identity_snapshot,
    p_item_id, v_item_snapshot, p_actor_id
  ) RETURNING id INTO v_artwork_id;
  RETURN v_artwork_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.protect_sicoob_order_artwork_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Versões de arte não podem ser excluídas.';
  END IF;
  IF NEW.order_id IS DISTINCT FROM OLD.order_id
     OR NEW.version IS DISTINCT FROM OLD.version
     OR NEW.file_path IS DISTINCT FROM OLD.file_path
     OR NEW.file_sha256 IS DISTINCT FROM OLD.file_sha256
     OR NEW.identity_snapshot IS DISTINCT FROM OLD.identity_snapshot
     OR NEW.sicoob_order_item_id IS DISTINCT FROM OLD.sicoob_order_item_id
     OR NEW.personalization_snapshot IS DISTINCT FROM OLD.personalization_snapshot
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'A versão de arte é imutável.';
  END IF;
  -- O mockup pode ser vinculado depois da geracao, mas nunca trocado: a prova
  -- de qual mockup foi aprovado nao pode ser reescrita.
  IF NEW.mockup_id IS DISTINCT FROM OLD.mockup_id AND OLD.mockup_id IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'O mockup vinculado à versão de arte não pode ser trocado.';
  END IF;
  IF NEW.is_latest IS DISTINCT FROM OLD.is_latest
     AND current_setting('app.sicoob_artwork_operation', true) IS DISTINCT FROM 'version' THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Somente uma nova versão pode substituir a arte vigente.';
  END IF;
  IF (NEW.status IS DISTINCT FROM OLD.status
      OR NEW.feedback IS DISTINCT FROM OLD.feedback
      OR NEW.decided_by IS DISTINCT FROM OLD.decided_by
      OR NEW.decided_at IS DISTINCT FROM OLD.decided_at)
     AND current_setting('app.sicoob_artwork_operation', true) IS DISTINCT FROM 'decide' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'A decisão exige o fluxo formal de aprovação da arte.';
  END IF;
  RETURN NEW;
END;
$$;

-- Com arte por item, "a arte aprovada" passa a ser o conjunto de versoes
-- vigentes: nenhuma delas pode estar pendente, rejeitada ou em revisao.
CREATE OR REPLACE FUNCTION public.require_sicoob_artwork_before_production()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IN ('logistic', 'in_production')
     AND OLD.status IS DISTINCT FROM NEW.status
     AND (
       NEW.is_pilot_order IS TRUE
       OR EXISTS (SELECT 1 FROM public.sicoob_order_artwork_versions a WHERE a.order_id = NEW.id)
     )
     AND NOT EXISTS (
       SELECT 1 FROM public.sicoob_order_artwork_versions a
        WHERE a.order_id = NEW.id AND a.is_latest AND a.status = 'approved'
     ) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'A versão vigente da arte precisa estar aprovada antes da produção.';
  END IF;
  IF NEW.status IN ('logistic', 'in_production')
     AND OLD.status IS DISTINCT FROM NEW.status
     AND EXISTS (
       SELECT 1 FROM public.sicoob_order_artwork_versions a
        WHERE a.order_id = NEW.id AND a.is_latest AND a.status IS DISTINCT FROM 'approved'
     ) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Toda versão vigente de arte por item precisa estar aprovada antes da produção.';
  END IF;
  RETURN NEW;
END;
$$;

-- Comparacao entre versoes consecutivas do mesmo escopo (pedido ou item).
CREATE OR REPLACE VIEW public.sicoob_order_artwork_version_changes
WITH (security_invoker = on) AS
SELECT
  cur.id,
  cur.order_id,
  cur.sicoob_order_item_id,
  cur.version,
  cur.status,
  cur.is_latest,
  cur.mockup_id,
  prev.id AS previous_id,
  prev.version AS previous_version,
  prev.status AS previous_status,
  prev.file_sha256 AS previous_file_sha256,
  prev.personalization_snapshot AS previous_personalization_snapshot,
  (prev.id IS NOT NULL) AS has_previous,
  (prev.id IS NOT NULL AND prev.file_sha256 IS DISTINCT FROM cur.file_sha256) AS file_changed,
  (
    prev.id IS NOT NULL
    AND prev.personalization_snapshot IS DISTINCT FROM cur.personalization_snapshot
  ) AS specification_changed,
  cur.created_at
FROM public.sicoob_order_artwork_versions cur
LEFT JOIN LATERAL (
  SELECT p.id, p.version, p.status, p.file_sha256, p.personalization_snapshot
    FROM public.sicoob_order_artwork_versions p
   WHERE p.order_id = cur.order_id
     AND COALESCE(p.sicoob_order_item_id, p.order_id) = COALESCE(cur.sicoob_order_item_id, cur.order_id)
     AND p.version < cur.version
   ORDER BY p.version DESC
   LIMIT 1
) prev ON TRUE;

-- A view herda a RLS das tabelas de origem (security_invoker); o acesso pelo
-- PostgREST precisa de grant explicito.
GRANT SELECT ON public.sicoob_order_artwork_version_changes TO authenticated;

REVOKE ALL ON FUNCTION public.create_sicoob_order_artwork_version(uuid, uuid, text, text, jsonb, uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.create_sicoob_order_artwork_version(uuid, uuid, text, text, jsonb, uuid) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_sicoob_order_artwork_version(uuid, uuid, text, text, jsonb, uuid) TO service_role;
CREATE TRIGGER tr_protect_sicoob_order_artwork_version
BEFORE UPDATE OR DELETE ON public.sicoob_order_artwork_versions
FOR EACH ROW EXECUTE FUNCTION public.protect_sicoob_order_artwork_version();

CREATE TRIGGER tr_require_sicoob_artwork_before_production
BEFORE UPDATE OF status ON public.sicoob_orders
FOR EACH ROW EXECUTE FUNCTION public.require_sicoob_artwork_before_production();

REVOKE ALL ON FUNCTION public.protect_sicoob_order_artwork_version() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.require_sicoob_artwork_before_production() FROM PUBLIC;
