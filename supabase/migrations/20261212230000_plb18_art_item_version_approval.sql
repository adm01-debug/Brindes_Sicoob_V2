-- PLB-18: versao de arte por ITEM da proposta, com especificacao tecnica
-- congelada e fluxo de aprovacao/comparacao entre versoes.
--
-- Reaproveita art_file_attachments (ja usado por ArtFileUpload.tsx, ligado a
-- mockup_id e quote_id) em vez de criar uma tabela paralela. Hoje essa tabela
-- so liga a arte a PROPOSTA inteira, nao ao item, nao versiona e nao tem
-- fluxo de aprovacao -- entao nada impede produzir com arte desatualizada em
-- relacao a tecnica/cor/area aprovadas para aquele item.
--
-- Confirmado por introspeccao direta no banco (nao so pelas migrations, que
-- tem divergencia conhecida/catalogada em DB-01/PLC-24): colunas atuais sao
-- id, user_id, mockup_id, quote_id, file_url, file_path, original_name,
-- mime_type, file_size_bytes, file_extension, notes, created_at, updated_at;
-- policies sao todas "auth.uid() = user_id" (dono only, sem revisor); tabela
-- vazia em producao (0 linhas) -- extensao aditiva, sem risco de dado.

ALTER TABLE public.art_file_attachments
  ADD COLUMN IF NOT EXISTS quote_item_id uuid REFERENCES public.quote_items(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS version_number integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS spec_snapshot jsonb,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending_review',
  ADD COLUMN IF NOT EXISTS reviewed_by uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS reviewer_notes text,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;

ALTER TABLE public.art_file_attachments
  DROP CONSTRAINT IF EXISTS art_file_attachments_status_check;
ALTER TABLE public.art_file_attachments
  ADD CONSTRAINT art_file_attachments_status_check
  CHECK (status IN ('pending_review', 'approved', 'rejected', 'revision_requested'));

CREATE INDEX IF NOT EXISTS idx_art_file_attachments_quote_item
  ON public.art_file_attachments(quote_item_id);

-- Versionamento automatico: cada novo arquivo vinculado ao mesmo
-- quote_item_id recebe o proximo numero (1, 2, 3...), nunca reaproveita, e
-- sempre nasce como pending_review (nunca herda approved da versao anterior).
CREATE OR REPLACE FUNCTION public.set_art_attachment_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.quote_item_id IS NOT NULL THEN
    SELECT COALESCE(MAX(version_number), 0) + 1
      INTO NEW.version_number
      FROM public.art_file_attachments
      WHERE quote_item_id = NEW.quote_item_id;
    NEW.status := 'pending_review';
    NEW.reviewed_by := NULL;
    NEW.reviewer_notes := NULL;
    NEW.reviewed_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_art_attachment_version ON public.art_file_attachments;
CREATE TRIGGER trg_art_attachment_version
BEFORE INSERT ON public.art_file_attachments
FOR EACH ROW EXECUTE FUNCTION public.set_art_attachment_version();

-- Aprovar/rejeitar/pedir revisao de uma versao de arte. So quem pode
-- gerenciar a proposta do item (dono da proposta ou can_manage_quotes).
-- SECURITY DEFINER para poder gravar reviewed_by mesmo com a policy de
-- SELECT/UPDATE restrita ao dono do arquivo.
CREATE OR REPLACE FUNCTION public.review_art_attachment(
  p_attachment_id uuid,
  p_status text,
  p_notes text DEFAULT NULL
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

  SELECT a.* INTO v_row FROM public.art_file_attachments a WHERE a.id = p_attachment_id;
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

GRANT EXECUTE ON FUNCTION public.review_art_attachment(uuid, text, text) TO authenticated;

-- SELECT: mantem o dono do arquivo (compatibilidade com uso atual fora de
-- item, ex. mockup solto) e acrescenta quem pode gerenciar a proposta do
-- item (vendedor dono da proposta ou supervisor/admin/manager) -- sem isso
-- o revisor nunca enxergaria a arte de outra pessoa para aprovar.
DROP POLICY IF EXISTS "Users view own art files" ON public.art_file_attachments;
CREATE POLICY "art_file_attachments_select_scope"
ON public.art_file_attachments FOR SELECT TO authenticated
USING (
  (SELECT auth.uid()) = user_id
  OR EXISTS (
    SELECT 1 FROM public.quote_items qi
    JOIN public.quotes q ON q.id = qi.quote_id
    WHERE qi.id = art_file_attachments.quote_item_id
      AND (q.seller_id = (SELECT auth.uid())
           OR public.can_manage_quotes((SELECT auth.uid())))
  )
);

COMMENT ON COLUMN public.art_file_attachments.quote_item_id IS
  'PLB-18: liga a arte ao item da proposta (nullable para manter uso legado por mockup/quote inteiro).';
COMMENT ON COLUMN public.art_file_attachments.spec_snapshot IS
  'PLB-18: copia congelada de quote_item_personalizations no momento do envio, para comparar com a especificacao atual.';
