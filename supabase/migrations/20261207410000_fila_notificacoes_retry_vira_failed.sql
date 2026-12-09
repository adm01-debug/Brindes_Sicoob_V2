-- Republicacao de 20261207140000_fila_notificacoes_agendadas.sql.
-- finish_scheduled_notification gravava status = 'retry' (outcome do worker), que nao esta no CHECK novo
-- (scheduled, sending, sent, failed, uncertain, cancelled): 23514 e os retries nunca funcionavam. 'retry' passa a gravar
-- 'failed', que o claim ja trata como retentavel (limite de 5 tentativas no filtro do claim).
-- Migration mesclada e imutavel: a original sai da allowlist e esta versao entra no mesmo lugar.

-- F-057#1: lease da fila de notificacoes agendadas.
-- Causa raiz: public.scheduled_notifications tinha status/retry_count/last_attempt mas nenhuma
-- primitiva de reserva atomica, entao nenhum worker podia consumir a fila sem risco de
-- entrega dupla. send-notification grava status='scheduled' e nada nunca disparava.
-- Entrega e por linha (uma notificacao pode ir para e-mail E push), por isso
-- 'sending'/'uncertain' e o token de lease. Nao envia mensagem nem instala cron.

ALTER TABLE public.scheduled_notifications
  ADD COLUMN IF NOT EXISTS lease_token uuid,
  ADD COLUMN IF NOT EXISTS lease_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS error_code text,
  ADD COLUMN IF NOT EXISTS provider_response jsonb,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- A constraint original nao conhece 'sending'/'uncertain'; reescreve preservando os valores antigos.
DO $c$
DECLARE v_name text;
BEGIN
  FOR v_name IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.scheduled_notifications'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE public.scheduled_notifications DROP CONSTRAINT %I', v_name);
  END LOOP;
END
$c$;
ALTER TABLE public.scheduled_notifications
  ADD CONSTRAINT scheduled_notifications_status_check CHECK (
    status IN ('scheduled', 'sending', 'sent', 'failed', 'uncertain', 'cancelled')
  );

-- Consulta do worker: so as linhas vencidas e ainda nao consumidas.
CREATE INDEX IF NOT EXISTS idx_scheduled_notif_due
  ON public.scheduled_notifications (scheduled_for, id)
  WHERE status IN ('scheduled', 'failed');

ALTER TABLE public.scheduled_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.scheduled_notifications FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.scheduled_notifications TO service_role;

-- Reserva uma linha vencida. Lease vencido sem confirmacao vira 'uncertain':
-- um processo que caiu depois de enviar nao pode disparar de novo as cegas.
CREATE OR REPLACE FUNCTION public.claim_scheduled_notification()
RETURNS SETOF public.scheduled_notifications
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
  UPDATE public.scheduled_notifications
    SET status = 'uncertain', error_code = 'lease_expirado', lease_token = NULL,
        lease_expires_at = NULL, updated_at = clock_timestamp()
  WHERE status = 'sending' AND lease_expires_at <= clock_timestamp();

  SELECT id INTO v_id
  FROM public.scheduled_notifications
  WHERE status IN ('scheduled', 'failed')
    AND scheduled_for <= now()
    AND COALESCE(retry_count, 0) < 5
  ORDER BY scheduled_for, id
  FOR UPDATE SKIP LOCKED
  LIMIT 1;

  IF v_id IS NULL THEN RETURN; END IF;

  RETURN QUERY
  UPDATE public.scheduled_notifications
    SET status = 'sending',
        retry_count = COALESCE(retry_count, 0) + 1,
        last_attempt = clock_timestamp(),
        lease_token = gen_random_uuid(),
        lease_expires_at = clock_timestamp() + interval '60 seconds',
        updated_at = clock_timestamp()
  WHERE id = v_id
  RETURNING *;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_scheduled_notification() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_scheduled_notification() TO service_role;

-- Confirma a entrega. Devolve false quando o lease ja nao e mais valido: o worker
-- responde 503 em vez de fingir sucesso.
CREATE OR REPLACE FUNCTION public.finish_scheduled_notification(
  p_id uuid,
  p_lease_token uuid,
  p_outcome text,
  p_error_code text DEFAULT NULL,
  p_provider_response jsonb DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_outcome IS NULL OR p_outcome NOT IN ('sent', 'retry', 'uncertain', 'failed') THEN
    RAISE EXCEPTION 'Resultado de entrega invalido.' USING ERRCODE = '22023';
  END IF;
  IF p_error_code IS NOT NULL AND p_error_code !~ '^[a-z0-9_]{1,80}$' THEN
    RAISE EXCEPTION 'Codigo de erro invalido.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.scheduled_notifications
    SET status = CASE
          WHEN p_outcome = 'retry' THEN 'failed'
          ELSE p_outcome
        END,
        scheduled_for = CASE
          WHEN p_outcome = 'retry'
            THEN now() + make_interval(secs => LEAST(900, 30 * power(2, GREATEST(COALESCE(retry_count, 1) - 1, 0)))::integer)
          ELSE scheduled_for
        END,
        -- 'failed' e definitivo: esgota as tentativas para o claim nao reenviar.
        retry_count = CASE
          WHEN p_outcome = 'failed' THEN GREATEST(COALESCE(retry_count, 0), 5)
          ELSE retry_count
        END,
        error_code = p_error_code,
        error_message = CASE WHEN p_outcome = 'sent' THEN NULL ELSE error_message END,
        provider_response = p_provider_response,
        lease_token = NULL,
        lease_expires_at = NULL,
        updated_at = clock_timestamp()
  WHERE id = p_id
    AND status = 'sending'
    AND lease_token = p_lease_token
    AND lease_expires_at > clock_timestamp();

  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.finish_scheduled_notification(uuid, uuid, text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finish_scheduled_notification(uuid, uuid, text, text, jsonb) TO service_role;

-- Rollback:
--   DROP FUNCTION IF EXISTS public.finish_scheduled_notification(uuid, uuid, text, text, jsonb);
--   DROP FUNCTION IF EXISTS public.claim_scheduled_notification();
--   ALTER TABLE public.scheduled_notifications DROP CONSTRAINT IF EXISTS scheduled_notifications_status_check;
--   ALTER TABLE public.scheduled_notifications ADD CONSTRAINT scheduled_notifications_status_check
--     CHECK (status IN ('scheduled','sent','failed','cancelled'));
