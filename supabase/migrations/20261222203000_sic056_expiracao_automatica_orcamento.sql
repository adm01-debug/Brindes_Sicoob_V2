-- SIC-056 — Expiração automática de orçamento.
--
-- Achado: a coluna `quotes.valid_until` existia desde 2025 e só era lida em dois
-- pontos (o link público de aprovação e a projeção dele). Nada marcava o
-- orçamento como vencido, então:
--
--   * orçamento com `valid_until` no passado continuava com status `sent`/`viewed`
--     e seguia aparecendo como pendente no painel do vendedor;
--   * o vendedor conseguia aprovar internamente um orçamento vencido
--     (a trava equivalente entra no guard `guard_quote_governance_write`
--     em 20261221150000_plc43, junto com esta migration);
--   * a conversão em pedido herdava preço de tabela que já tinha mudado.
--
-- O link público já recusava (`apply_local_quote_approval_response`: "IF
-- v_quote.valid_until::date < CURRENT_DATE THEN RETURN false"). Falta o lado
-- do fornecedor: marcar e bloquear.

-- 1) Status de expiração.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'quote_status' AND e.enumlabel = 'expired'
  ) THEN
    ALTER TYPE public.quote_status ADD VALUE IF NOT EXISTS 'expired';
  END IF;
EXCEPTION WHEN undefined_object THEN
  -- O status de orçamento é text/varchar em parte do schema; nesse caso não há
  -- enum a estender e o UPDATE abaixo funciona sem alteração.
  NULL;
END $$;

-- 2) Marcação em lote. Só toca orçamento que ainda pode virar pedido: vencido,
-- vigente (is_latest_version) e em status pré-decisão. Nunca mexe em rascunho
-- (o vendedor ainda está montando) nem em qualquer estado já decidido.
CREATE OR REPLACE FUNCTION public.expirar_orcamentos_vencidos()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_qtd integer;
BEGIN
  WITH alvo AS (
    UPDATE public.quotes q
       SET status = 'expired',
           updated_at = now()
     WHERE q.valid_until IS NOT NULL
       AND q.valid_until::date < CURRENT_DATE
       AND q.deleted_at IS NULL
       AND COALESCE(q.is_latest_version, true)
       AND q.status::text IN ('sent', 'viewed', 'pending')
    RETURNING q.id, q.seller_id
  ), hist AS (
    INSERT INTO public.quote_history (quote_id, user_id, action, description)
    SELECT a.id, a.seller_id, 'expired',
           'Orçamento expirado automaticamente por atingir a data de validade.'
      FROM alvo a
    RETURNING 1
  )
  SELECT count(*) INTO v_qtd FROM alvo;

  RETURN COALESCE(v_qtd, 0);
END;
$$;

REVOKE ALL ON FUNCTION public.expirar_orcamentos_vencidos() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expirar_orcamentos_vencidos() TO service_role;

COMMENT ON FUNCTION public.expirar_orcamentos_vencidos() IS
  'SIC-056: marca como expired os orcamentos vigentes que passaram de valid_until.';

-- 3) Agendamento diário, idempotente.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'expirar-orcamentos') THEN
    PERFORM cron.unschedule('expirar-orcamentos');
  END IF;
END $$;

SELECT cron.schedule(
  'expirar-orcamentos',
  '10 5 * * *',
  $cron$ SELECT public.expirar_orcamentos_vencidos(); $cron$
);
