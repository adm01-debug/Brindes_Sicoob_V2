-- PLA-T076: retencao, revogacao e recuperacao de anexos.
-- O prazo de guarda por bucket ja existe (SIC-101, `src/lib/sicoob/storage-retention.ts`)
-- e o descarte fisico roda em `scripts/sicoob/storage-gc.mjs`. Faltava a parte
-- auditavel: revogar um arquivo sem apagar, saber quando ele expurga e provar
-- que o acervo ainda abre (ensaio de recuperacao).
--
-- Regras:
--   * revogar nao apaga; marca motivo, autor e data, e o GC so apaga depois da
--     carencia de 30 dias — tempo de desfazer erro humano;
--   * documento fiscal com guarda legal nao pode ser revogado por conveniencia;
--   * o prazo de expurgo e derivado da politica, nunca digitado.

CREATE TABLE IF NOT EXISTS public.sicoob_attachment_retention (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket text NOT NULL,
  object_path text NOT NULL,
  order_id uuid REFERENCES public.sicoob_orders(id) ON DELETE RESTRICT,
  motivo text CHECK (motivo IN ('pedido_lgpd','pedido_cancelado','substituido_por_versao_nova','envio_indevido')),
  detalhe text,
  revoked_at timestamptz,
  revoked_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  restored_at timestamptz,
  restored_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (bucket, object_path),
  CHECK (
    (revoked_at IS NULL AND motivo IS NULL AND revoked_by IS NULL)
    OR (revoked_at IS NOT NULL AND motivo IS NOT NULL AND revoked_by IS NOT NULL)
  ),
  CHECK (detalhe IS NULL OR char_length(detalhe) <= 1000)
);

CREATE INDEX IF NOT EXISTS idx_sicoob_attachment_retention_revogados
  ON public.sicoob_attachment_retention(revoked_at)
  WHERE revoked_at IS NOT NULL;

ALTER TABLE public.sicoob_attachment_retention ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sicoob_attachment_retention_read ON public.sicoob_attachment_retention;
CREATE POLICY sicoob_attachment_retention_read ON public.sicoob_attachment_retention
FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'admin')
  OR (order_id IS NOT NULL AND public.sicoob_current_actor_can_manage_fulfillment(order_id))
);

GRANT SELECT ON public.sicoob_attachment_retention TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.sicoob_attachment_retention FROM authenticated, anon, PUBLIC;

DROP TRIGGER IF EXISTS trg_sicoob_attachment_retention_updated_at ON public.sicoob_attachment_retention;
CREATE TRIGGER trg_sicoob_attachment_retention_updated_at
BEFORE UPDATE ON public.sicoob_attachment_retention
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Politica de guarda por bucket, espelhando SICOOB_BUCKETS do front.
-- Documento fiscal e comprovante de entrega tem guarda legal de 5 anos.
CREATE OR REPLACE FUNCTION public.pla_t076_politica_retencao(p_bucket text)
RETURNS TABLE (retention_days integer, guarda_legal boolean)
LANGUAGE sql
IMMUTABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT CASE p_bucket
           WHEN 'sicoob-order-documents' THEN 1825
           WHEN 'sicoob-document-quarantine' THEN 7
           WHEN 'mockup-art-files' THEN 730
         END,
         COALESCE(p_bucket = 'sicoob-order-documents', false);
$$;

REVOKE ALL ON FUNCTION public.pla_t076_politica_retencao(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pla_t076_politica_retencao(text) TO authenticated;

-- Registra a intencao de guarda de um objeto (idempotente).
CREATE OR REPLACE FUNCTION public.register_sicoob_attachment_retention(
  p_bucket text,
  p_object_path text,
  p_order_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_id uuid;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Autenticacao obrigatoria.';
  END IF;
  IF p_order_id IS NOT NULL
     AND NOT public.sicoob_current_actor_can_manage_fulfillment(p_order_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuario sem competencia nesta cooperativa.';
  END IF;
  IF public.pla_t076_politica_retencao(p_bucket) IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Bucket sem politica de retencao declarada.';
  END IF;

  INSERT INTO public.sicoob_attachment_retention (bucket, object_path, order_id)
  VALUES (p_bucket, p_object_path, p_order_id)
  ON CONFLICT (bucket, object_path) DO UPDATE SET updated_at = now()
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.register_sicoob_attachment_retention(text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_sicoob_attachment_retention(text, text, uuid) TO authenticated;

-- Revoga: sai de circulacao, continua no bucket ate a carencia vencer.
CREATE OR REPLACE FUNCTION public.revoke_sicoob_attachment(
  p_bucket text,
  p_object_path text,
  p_motivo text,
  p_detalhe text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_row public.sicoob_attachment_retention%ROWTYPE;
  v_legal boolean;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Autenticacao obrigatoria.';
  END IF;

  SELECT * INTO v_row FROM public.sicoob_attachment_retention
   WHERE bucket = p_bucket AND object_path = p_object_path
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Arquivo nao registrado para retencao.';
  END IF;
  IF v_row.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Arquivo ja esta revogado.';
  END IF;

  IF NOT public.has_role(v_actor, 'admin') THEN
    IF v_row.order_id IS NULL OR NOT public.sicoob_current_actor_can_manage_fulfillment(v_row.order_id) THEN
      RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuario sem competencia sobre este arquivo.';
    END IF;
  END IF;

  SELECT guarda_legal INTO v_legal FROM public.pla_t076_politica_retencao(p_bucket);
  IF v_legal AND p_motivo <> 'pedido_lgpd' THEN
    RAISE EXCEPTION USING ERRCODE = '23514',
      MESSAGE = 'Documento com guarda legal so sai por pedido do titular (LGPD).';
  END IF;
  IF p_motivo IN ('pedido_lgpd', 'envio_indevido')
     AND (p_detalhe IS NULL OR char_length(btrim(p_detalhe)) < 20) THEN
    RAISE EXCEPTION USING ERRCODE = '23514',
      MESSAGE = 'Este motivo exige detalhe de ao menos 20 caracteres para a trilha.';
  END IF;

  UPDATE public.sicoob_attachment_retention
     SET revoked_at = now(),
         revoked_by = v_actor,
         motivo = p_motivo,
         detalhe = NULLIF(btrim(p_detalhe), '')
   WHERE id = v_row.id;

  RETURN v_row.id;
END;
$$;

REVOKE ALL ON FUNCTION public.revoke_sicoob_attachment(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revoke_sicoob_attachment(text, text, text, text) TO authenticated;

-- Desfaz a revogacao dentro da carencia de 30 dias.
CREATE OR REPLACE FUNCTION public.restore_sicoob_attachment(p_bucket text, p_object_path text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_row public.sicoob_attachment_retention%ROWTYPE;
BEGIN
  IF v_actor IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Autenticacao obrigatoria.';
  END IF;
  SELECT * INTO v_row FROM public.sicoob_attachment_retention
   WHERE bucket = p_bucket AND object_path = p_object_path
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'Arquivo nao registrado para retencao.';
  END IF;
  IF v_row.revoked_at IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Arquivo nao esta revogado.';
  END IF;
  IF v_row.revoked_at < now() - interval '30 days' THEN
    RAISE EXCEPTION USING ERRCODE = '23514',
      MESSAGE = 'Carencia de 30 dias vencida: recupere por restauracao de backup.';
  END IF;
  IF NOT public.has_role(v_actor, 'admin')
     AND (v_row.order_id IS NULL OR NOT public.sicoob_current_actor_can_manage_fulfillment(v_row.order_id)) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Usuario sem competencia sobre este arquivo.';
  END IF;

  UPDATE public.sicoob_attachment_retention
     SET revoked_at = NULL,
         revoked_by = NULL,
         motivo = NULL,
         detalhe = NULL,
         restored_at = now(),
         restored_by = v_actor
   WHERE id = v_row.id;
END;
$$;

REVOKE ALL ON FUNCTION public.restore_sicoob_attachment(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restore_sicoob_attachment(text, text) TO authenticated;

-- Prazo declarado ao titular (LGPD) e para quem opera a fila de descarte.
CREATE OR REPLACE FUNCTION public.get_sicoob_attachment_retention(p_bucket text, p_object_path text)
RETURNS TABLE (
  retention_days integer,
  guarda_legal boolean,
  revoked_at timestamptz,
  motivo text,
  expurgo_em timestamptz,
  dias_restantes integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT p.retention_days,
         p.guarda_legal,
         r.revoked_at,
         r.motivo,
         CASE WHEN p.retention_days IS NULL THEN NULL
              ELSE COALESCE(r.revoked_at, r.created_at) + (p.retention_days || ' days')::interval
         END,
         CASE WHEN p.retention_days IS NULL THEN NULL
              ELSE GREATEST(0, p.retention_days - EXTRACT(DAY FROM now() - COALESCE(r.revoked_at, r.created_at))::integer)
         END
    FROM public.pla_t076_politica_retencao(p_bucket) p
    LEFT JOIN public.sicoob_attachment_retention r
      ON r.bucket = p_bucket AND r.object_path = p_object_path
   WHERE p.retention_days IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.get_sicoob_attachment_retention(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_sicoob_attachment_retention(text, text) TO authenticated;

-- Amostra do ensaio de recuperacao: os registros mais antigos ainda vigentes.
CREATE OR REPLACE FUNCTION public.list_sicoob_attachment_retention_sample(p_limit integer DEFAULT 25)
RETURNS TABLE (bucket text, object_path text, order_id uuid, created_at timestamptz, revoked_at timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Ensaio de recuperacao restrito a administradores.';
  END IF;
  RETURN QUERY
    SELECT r.bucket, r.object_path, r.order_id, r.created_at, r.revoked_at
      FROM public.sicoob_attachment_retention r
     WHERE r.revoked_at IS NULL
     ORDER BY r.created_at
     LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 25), 200));
END;
$$;

REVOKE ALL ON FUNCTION public.list_sicoob_attachment_retention_sample(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_sicoob_attachment_retention_sample(integer) TO authenticated;