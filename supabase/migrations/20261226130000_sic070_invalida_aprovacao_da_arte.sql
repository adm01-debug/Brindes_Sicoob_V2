-- SIC-070: a aprovação da arte deixa de sobreviver a uma mudança comercial.
--
-- O vínculo arte <-> item já existe (PLB-18: `art_file_attachments.quote_item_id`
-- na proposta e `sicoob_order_artwork_versions.sicoob_order_item_id` no pedido).
-- Faltava a invalidação: trocar item, quantidade ou técnica mantinha a arte
-- "aprovada" (no máximo com um aviso na tela da proposta).
--
-- Regra: versão pendente ou aprovada passa a `invalidated`, com motivo. Na
-- proposta, a rejeitada ou em revisão mantém o status e ganha o mesmo carimbo
-- (`invalidated_at`), senão poderia ser aprovada para um item que nunca viu.
-- Quem decidiu e quando continuam gravados (é o histórico); para voltar a ter
-- aprovação é preciso enviar uma nova versão. Preço não invalida arte.
--
--   * Pedido: mudou um item -> caem a arte daquele item e a arte do pedido
--     inteiro. O gatilho `require_sicoob_artwork_before_production` já barra
--     qualquer versão vigente diferente de `approved`.
--   * Proposta: quantidade/produto/cor/tamanho no item, ou especificação
--     diferente da congelada em `spec_snapshot`. A comparação da
--     especificação é adiada para o fim da transação porque
--     `save_quote_atomic` apaga e recria as personalizações a cada salvamento.
--   * Prova: versão já decidida não é excluída pelo usuário, e o arquivo de uma
--     versão de item não é sobrescrito nem apagado no Storage.

-- ---------------------------------------------------------------------------
-- 1. Pedido Sicoob
-- ---------------------------------------------------------------------------
ALTER TABLE public.sicoob_order_artwork_versions
  ADD COLUMN IF NOT EXISTS invalidated_at timestamptz,
  ADD COLUMN IF NOT EXISTS invalidation_reason text;

ALTER TABLE public.sicoob_order_artwork_versions
  DROP CONSTRAINT IF EXISTS sicoob_order_artwork_versions_status_check,
  DROP CONSTRAINT IF EXISTS sicoob_order_artwork_versions_check1,
  DROP CONSTRAINT IF EXISTS sicoob_order_artwork_versions_decision_check,
  DROP CONSTRAINT IF EXISTS sicoob_order_artwork_versions_invalidation_check;

ALTER TABLE public.sicoob_order_artwork_versions
  ADD CONSTRAINT sicoob_order_artwork_versions_status_check
    CHECK (status IN ('pending', 'approved', 'rejected', 'revision', 'invalidated')),
  -- Uma versão invalidada pode ter sido aprovada (tem decisor) ou ainda estar
  -- pendente (não tem): a invalidação não reescreve a decisão.
  ADD CONSTRAINT sicoob_order_artwork_versions_decision_check
    CHECK (
      (status = 'pending' AND decided_by IS NULL AND decided_at IS NULL)
      OR (status IN ('approved', 'rejected', 'revision') AND decided_by IS NOT NULL AND decided_at IS NOT NULL)
      OR (status = 'invalidated' AND (decided_by IS NULL) = (decided_at IS NULL))
    ),
  ADD CONSTRAINT sicoob_order_artwork_versions_invalidation_check
    CHECK (
      (status = 'invalidated') = (invalidated_at IS NOT NULL)
      AND (status = 'invalidated') = (invalidation_reason IS NOT NULL)
    );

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
  IF NEW.invalidated_at IS DISTINCT FROM OLD.invalidated_at
     OR NEW.invalidation_reason IS DISTINCT FROM OLD.invalidation_reason
     OR (NEW.status IS DISTINCT FROM OLD.status AND 'invalidated' IN (NEW.status, OLD.status)) THEN
    IF current_setting('app.sicoob_artwork_operation', true) IS DISTINCT FROM 'invalidate'
       OR OLD.status NOT IN ('pending', 'approved')
       OR NEW.status IS DISTINCT FROM 'invalidated'
       OR NEW.feedback IS DISTINCT FROM OLD.feedback
       OR NEW.decided_by IS DISTINCT FROM OLD.decided_by
       OR NEW.decided_at IS DISTINCT FROM OLD.decided_at THEN
      RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'A invalidação da arte só acontece por mudança no item do pedido.';
    END IF;
    RETURN NEW;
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

CREATE OR REPLACE FUNCTION public.invalidate_sicoob_artwork_on_item_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_order_id uuid;
  v_item_id uuid;
  v_reason text;
  v_changes text[] := '{}';
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_order_id := NEW.order_id;
    v_item_id := NEW.id;
    v_reason := format('Item adicionado ao pedido: %s.', NEW.product_name);
  ELSIF TG_OP = 'DELETE' THEN
    v_order_id := OLD.order_id;
    v_item_id := OLD.id;
    v_reason := format('Item removido do pedido: %s.', OLD.product_name);
  ELSE
    v_order_id := NEW.order_id;
    v_item_id := NEW.id;
    IF NEW.product_id IS DISTINCT FROM OLD.product_id
       OR NEW.product_sku IS DISTINCT FROM OLD.product_sku
       OR (NEW.product_id IS NULL AND NEW.product_name IS DISTINCT FROM OLD.product_name) THEN
      v_changes := v_changes || 'produto trocado'::text;
    END IF;
    IF NEW.quantity IS DISTINCT FROM OLD.quantity THEN
      v_changes := v_changes || format('quantidade de %s para %s', OLD.quantity, NEW.quantity);
    END IF;
    IF NEW.variant_id IS DISTINCT FROM OLD.variant_id
       OR NEW.color_name IS DISTINCT FROM OLD.color_name
       OR NEW.color_hex IS DISTINCT FROM OLD.color_hex
       OR NEW.size_code IS DISTINCT FROM OLD.size_code THEN
      v_changes := v_changes || 'cor, tamanho ou variante'::text;
    END IF;
    IF NEW.personalization_snapshot IS DISTINCT FROM OLD.personalization_snapshot THEN
      v_changes := v_changes || 'técnica ou especificação da personalização'::text;
    END IF;
    IF cardinality(v_changes) = 0 THEN
      RETURN NULL;
    END IF;
    v_reason := format('Item alterado (%s): %s.', NEW.product_name, array_to_string(v_changes, '; '));
  END IF;

  PERFORM set_config('app.sicoob_artwork_operation', 'invalidate', true);
  UPDATE public.sicoob_order_artwork_versions
     SET status = 'invalidated',
         invalidated_at = clock_timestamp(),
         invalidation_reason = v_reason
   WHERE order_id = v_order_id
     AND is_latest
     AND status IN ('pending', 'approved')
     AND (sicoob_order_item_id IS NULL OR sicoob_order_item_id = v_item_id);
  PERFORM set_config('app.sicoob_artwork_operation', '', true);
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.invalidate_sicoob_artwork_on_item_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS tr_invalidate_sicoob_artwork_on_item_change ON public.sicoob_order_items;
CREATE TRIGGER tr_invalidate_sicoob_artwork_on_item_change
AFTER INSERT OR UPDATE OR DELETE ON public.sicoob_order_items
FOR EACH ROW EXECUTE FUNCTION public.invalidate_sicoob_artwork_on_item_change();

-- ---------------------------------------------------------------------------
-- 2. Proposta
-- ---------------------------------------------------------------------------
ALTER TABLE public.art_file_attachments
  ADD COLUMN IF NOT EXISTS invalidated_at timestamptz,
  ADD COLUMN IF NOT EXISTS invalidation_reason text;

ALTER TABLE public.art_file_attachments
  DROP CONSTRAINT IF EXISTS art_file_attachments_status_check,
  DROP CONSTRAINT IF EXISTS art_file_attachments_invalidation_check;
ALTER TABLE public.art_file_attachments
  ADD CONSTRAINT art_file_attachments_status_check
    CHECK (status IN ('pending_review', 'approved', 'rejected', 'revision_requested', 'invalidated')),
  ADD CONSTRAINT art_file_attachments_invalidation_check
    CHECK (
      (invalidated_at IS NULL) = (invalidation_reason IS NULL)
      AND (status <> 'invalidated' OR invalidated_at IS NOT NULL)
      AND (invalidated_at IS NULL OR status IN ('invalidated', 'rejected', 'revision_requested'))
    );

-- A especificação congelada ainda é a do item? Mesmos sete campos que
-- `quoteItemArtVersionService` grava em `spec_snapshot`.
CREATE OR REPLACE FUNCTION public.quote_item_art_spec_is_current(
  p_quote_item_id uuid,
  p_snapshot jsonb
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  WITH current_spec AS (
    SELECT jsonb_build_object(
             'technique_id', p.technique_id,
             'technique_name', p.technique_name,
             'colors_count', p.colors_count,
             'positions_count', p.positions_count,
             'area_cm2', p.area_cm2,
             'width_cm', p.width_cm,
             'height_cm', p.height_cm
           ) AS spec
      FROM public.quote_item_personalizations p
     WHERE p.quote_item_id = p_quote_item_id
  )
  SELECT CASE
    WHEN p_snapshot IS NULL OR jsonb_typeof(p_snapshot) = 'null'
      THEN NOT EXISTS (SELECT 1 FROM current_spec)
    ELSE (SELECT count(*) FROM current_spec) = 1
      AND EXISTS (
        SELECT 1 FROM current_spec c
         WHERE c.spec = jsonb_build_object(
           'technique_id', p_snapshot -> 'technique_id',
           'technique_name', p_snapshot -> 'technique_name',
           'colors_count', p_snapshot -> 'colors_count',
           'positions_count', p_snapshot -> 'positions_count',
           'area_cm2', p_snapshot -> 'area_cm2',
           'width_cm', p_snapshot -> 'width_cm',
           'height_cm', p_snapshot -> 'height_cm'
         )
      )
  END;
$$;

REVOKE ALL ON FUNCTION public.quote_item_art_spec_is_current(uuid, jsonb) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.invalidate_quote_art_on_item_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_changes text[] := '{}';
BEGIN
  IF NEW.product_id IS DISTINCT FROM OLD.product_id
     OR NEW.product_sku IS DISTINCT FROM OLD.product_sku
     OR (NEW.product_id IS NULL AND NEW.product_name IS DISTINCT FROM OLD.product_name) THEN
    v_changes := v_changes || 'produto trocado'::text;
  END IF;
  IF NEW.quantity IS DISTINCT FROM OLD.quantity THEN
    v_changes := v_changes || format('quantidade de %s para %s', OLD.quantity, NEW.quantity);
  END IF;
  IF NEW.source_variant_id IS DISTINCT FROM OLD.source_variant_id
     OR NEW.color_name IS DISTINCT FROM OLD.color_name
     OR NEW.color_hex IS DISTINCT FROM OLD.color_hex
     OR NEW.size_code IS DISTINCT FROM OLD.size_code
     OR NEW.gender IS DISTINCT FROM OLD.gender THEN
    v_changes := v_changes || 'cor, tamanho ou variante'::text;
  END IF;
  IF cardinality(v_changes) = 0 THEN
    RETURN NULL;
  END IF;

  UPDATE public.art_file_attachments
     SET status = CASE WHEN status IN ('pending_review', 'approved') THEN 'invalidated' ELSE status END,
         invalidated_at = clock_timestamp(),
         invalidation_reason = format('Item alterado: %s.', array_to_string(v_changes, '; '))
   WHERE quote_item_id = NEW.id
     AND invalidated_at IS NULL;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.invalidate_quote_art_on_spec_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_item_ids uuid[];
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_item_ids := ARRAY[NEW.quote_item_id];
  ELSIF TG_OP = 'DELETE' THEN
    v_item_ids := ARRAY[OLD.quote_item_id];
  ELSE
    v_item_ids := ARRAY[OLD.quote_item_id, NEW.quote_item_id];
  END IF;

  UPDATE public.art_file_attachments a
     SET status = CASE WHEN a.status IN ('pending_review', 'approved') THEN 'invalidated' ELSE a.status END,
         invalidated_at = clock_timestamp(),
         invalidation_reason = 'Técnica ou especificação da personalização alterada.'
   WHERE a.quote_item_id = ANY (v_item_ids)
     AND a.invalidated_at IS NULL
     AND NOT public.quote_item_art_spec_is_current(a.quote_item_id, a.spec_snapshot);
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.invalidate_quote_art_on_item_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.invalidate_quote_art_on_spec_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS tr_invalidate_quote_art_on_item_change ON public.quote_items;
CREATE TRIGGER tr_invalidate_quote_art_on_item_change
AFTER UPDATE ON public.quote_items
FOR EACH ROW EXECUTE FUNCTION public.invalidate_quote_art_on_item_change();

DROP TRIGGER IF EXISTS tr_invalidate_quote_art_on_spec_change ON public.quote_item_personalizations;
CREATE CONSTRAINT TRIGGER tr_invalidate_quote_art_on_spec_change
AFTER INSERT OR UPDATE OR DELETE ON public.quote_item_personalizations
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION public.invalidate_quote_art_on_spec_change();

-- As policies de dono deixam o autor do upload escrever em qualquer coluna pelo
-- PostgREST (inclusive `status = 'approved'`) e apagar uma versão já decidida,
-- junto com o histórico. Decisão, invalidação e prova só mudam pelas funções.
-- SECURITY INVOKER de propósito: dentro das funções, e na cascata da exclusão
-- do item, o current_user é o dono da tabela.
CREATE OR REPLACE FUNCTION public.protect_art_attachment_decision()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF current_user IN ('anon', 'authenticated')
       AND OLD.quote_item_id IS NOT NULL
       AND OLD.status <> 'pending_review' THEN
      RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Versão de arte já decidida ou invalidada é histórico e não pode ser excluída.';
    END IF;
    RETURN OLD;
  END IF;
  IF current_user IN ('anon', 'authenticated') AND (
    NEW.status IS DISTINCT FROM OLD.status
    OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
    OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
    OR NEW.reviewer_notes IS DISTINCT FROM OLD.reviewer_notes
    OR NEW.invalidated_at IS DISTINCT FROM OLD.invalidated_at
    OR NEW.invalidation_reason IS DISTINCT FROM OLD.invalidation_reason
    OR NEW.spec_snapshot IS DISTINCT FROM OLD.spec_snapshot
    OR NEW.quote_item_id IS DISTINCT FROM OLD.quote_item_id
    OR NEW.file_path IS DISTINCT FROM OLD.file_path
    OR NEW.file_url IS DISTINCT FROM OLD.file_url
    -- Prova de item já decidida ou invalidada: só a observação continua editável.
    OR (OLD.quote_item_id IS NOT NULL AND OLD.status <> 'pending_review'
        AND to_jsonb(NEW) - ARRAY['notes', 'updated_at'] IS DISTINCT FROM to_jsonb(OLD) - ARRAY['notes', 'updated_at'])
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'A decisão e a prova da arte só mudam pelo fluxo de aprovação.';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_art_attachment_decision() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS tr_protect_art_attachment_decision ON public.art_file_attachments;
CREATE TRIGGER tr_protect_art_attachment_decision
BEFORE UPDATE OR DELETE ON public.art_file_attachments
FOR EACH ROW EXECUTE FUNCTION public.protect_art_attachment_decision();

-- O arquivo é a própria prova: com as policies de dono do bucket, o autor podia
-- sobrescrever (ou apagar e subir outro) o arquivo de uma versão aprovada sem
-- tocar na tabela. Policies RESTRICTIVE somam-se às existentes; arquivos sem
-- versão de item (mockups, logos) continuam como antes. Na pasta de um usuário
-- só conta a versão registrada por ele: a policy de INSERT aceita qualquer
-- file_path, e sem isso um usuário travaria o arquivo de outro. `verified/` é
-- onde a `secure-upload` grava e não é pasta de ninguém.
CREATE OR REPLACE FUNCTION public.art_file_is_item_proof(p_path text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.art_file_attachments a
     WHERE a.quote_item_id IS NOT NULL AND a.file_path = p_path
       AND split_part(a.file_path, '/', 1) IN (a.user_id::text, 'verified')
  );
$$;

REVOKE ALL ON FUNCTION public.art_file_is_item_proof(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.art_file_is_item_proof(text) TO authenticated, service_role;

DROP POLICY IF EXISTS art_files_item_proof_no_update ON storage.objects;
CREATE POLICY art_files_item_proof_no_update ON storage.objects
AS RESTRICTIVE FOR UPDATE TO authenticated
USING (bucket_id <> 'mockup-art-files' OR NOT public.art_file_is_item_proof(name))
WITH CHECK (bucket_id <> 'mockup-art-files' OR NOT public.art_file_is_item_proof(name));

DROP POLICY IF EXISTS art_files_item_proof_no_delete ON storage.objects;
CREATE POLICY art_files_item_proof_no_delete ON storage.objects
AS RESTRICTIVE FOR DELETE TO authenticated
USING (bucket_id <> 'mockup-art-files' OR NOT public.art_file_is_item_proof(name));

CREATE OR REPLACE FUNCTION public.review_art_attachment(
  p_attachment_id uuid,
  p_status text,
  p_notes text DEFAULT NULL::text
)
RETURNS public.art_file_attachments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.art_file_attachments;
  v_allowed boolean;
BEGIN
  IF p_status NOT IN ('approved', 'rejected', 'revision_requested') THEN
    RAISE EXCEPTION 'status de revisão inválido: %', p_status USING ERRCODE = '22023';
  END IF;

  -- FOR UPDATE: um salvamento concorrente que invalide a versão é relido aqui.
  SELECT a.* INTO v_row FROM public.art_file_attachments a WHERE a.id = p_attachment_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'arte % não encontrada', p_attachment_id USING ERRCODE = 'P0002';
  END IF;

  IF v_row.quote_item_id IS NULL THEN
    RAISE EXCEPTION 'esta arte não está vinculada a um item de proposta' USING ERRCODE = '22023';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.quote_items qi
    JOIN public.quotes q ON q.id = qi.quote_id
    WHERE qi.id = v_row.quote_item_id
      AND (q.seller_id = auth.uid() OR public.can_manage_quotes(auth.uid()))
  ) INTO v_allowed;

  IF NOT COALESCE(v_allowed, false) THEN
    RAISE EXCEPTION 'sem permissão para revisar esta arte' USING ERRCODE = '42501';
  END IF;

  IF v_row.invalidated_at IS NOT NULL THEN
    RAISE EXCEPTION 'esta versão foi invalidada por mudança no item; envie uma nova versão' USING ERRCODE = '23514';
  END IF;

  IF p_status = 'approved'
     AND NOT public.quote_item_art_spec_is_current(v_row.quote_item_id, v_row.spec_snapshot) THEN
    RAISE EXCEPTION 'a especificação do item mudou desde o envio; envie uma nova versão' USING ERRCODE = '23514';
  END IF;

  UPDATE public.art_file_attachments
    SET status = p_status,
        reviewed_by = auth.uid(),
        reviewer_notes = p_notes,
        reviewed_at = now(),
        updated_at = now()
    WHERE id = p_attachment_id
    RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.review_art_attachment(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_art_attachment(uuid, text, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.protect_sicoob_order_artwork_version() FROM PUBLIC, anon, authenticated;
