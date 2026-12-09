-- EDG-15 / VAR-111 / NOV-030
--
-- O gatilho `dispatch_quote_webhook_event` (20261029213000:162-170) lê
-- `webhook_dispatcher_secret` do Vault e, sem ele, faz
-- `RAISE WARNING 'Webhook dispatcher não configurado no Vault'` e `RETURN NEW`
-- -- ou seja, nenhum evento comercial (orçamento, pedido, desconto, kit) chega
-- a n8n/ERP/Slack. `retry_failed_webhook_deliveries` lê o mesmo segredo.
-- Medido em 05/12/2026: o Vault de produção tinha só
-- `sicoob_approval_worker_secret`, `sicoob_internal_function_secret` e
-- `sicoob_project_url`, e nenhum secret de Edge `WEBHOOK_DISPATCHER_SECRET`.
--
-- Esta migration cria o item no Vault com um valor aleatório, de forma
-- idempotente. O MESMO valor precisa ser gravado no secret de Edge
-- `WEBHOOK_DISPATCHER_SECRET` (o `webhook-dispatcher` compara o cabeçalho
-- `x-sicoob-internal-secret` com ele, em `_shared/internal-service-auth.ts:34`).
-- Use `node scripts/provision-webhook-dispatcher-secret.mjs --ler` para ler o
-- valor gerado aqui e `--definir-secret-edge` para copiá-lo para a Edge.
--
-- Não sobrescreve um segredo já existente: rotacionar exige ação explícita.

DO $$
DECLARE
  v_existente text;
BEGIN
  SELECT decrypted_secret INTO v_existente
  FROM vault.decrypted_secrets
  WHERE name = 'webhook_dispatcher_secret'
  ORDER BY updated_at DESC
  LIMIT 1;

  IF v_existente IS NOT NULL THEN
    RAISE NOTICE 'webhook_dispatcher_secret já existe no Vault (% caracteres); nada a fazer.', length(v_existente);
    RETURN;
  END IF;

  PERFORM vault.create_secret(
    encode(extensions.gen_random_bytes(48), 'hex'),
    'webhook_dispatcher_secret',
    'EDG-15: segredo interno do webhook-dispatcher. Deve ser idêntico ao secret de Edge WEBHOOK_DISPATCHER_SECRET.'
  );

  RAISE NOTICE 'webhook_dispatcher_secret criado no Vault. Falta gravá-lo como WEBHOOK_DISPATCHER_SECRET na Edge.';
END;
$$;

-- Reagenda o retry de entregas: o cron existe desde 20260419132122, mas não
-- está em `cron.job` em produção (medido em 05/12/2026: só
-- `cleanup-webhook-logs`). Sem ele, uma entrega que falha não é reenviada.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'webhook-retry-failed') THEN
    PERFORM cron.schedule(
      'webhook-retry-failed',
      '*/10 * * * *',
      $cron$SELECT public.retry_failed_webhook_deliveries();$cron$
    );
    RAISE NOTICE 'cron webhook-retry-failed reagendado (a cada 10 min).';
  END IF;
END;
$$;
