import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(path, 'utf8');
const readDiretorio = (path) => readdirSync(path);

test('operações internas validam o segredo antes de criar cliente privilegiado', () => {
  for (const name of ['send-notification', 'process-batch-export', 'monthly-health-report', 'connections-auto-test']) {
    const source = read(`supabase/functions/${name}/index.ts`);
    const guard = source.indexOf('requireInternalService(req)');
    const client = source.indexOf('createClient(');
    assert.ok(guard >= 0, `${name} deve exigir segredo interno`);
    assert.ok(client >= 0 && guard < client, `${name} não pode criar service_role antes do guard`);
    assert.ok(source.search(/req\.method !== ['"]POST['"]/) < guard, `${name} deve rejeitar método antes do guard`);
  }
});

test('diagnóstico global e sincronização externa exigem autorização técnica', () => {
  const health = read('supabase/functions/system-healthcheck/index.ts');
  const sync = read('supabase/functions/external-connections-sync/index.ts');
  const panel = read('src/components/admin/connections/LastSyncRunPanel.tsx');

  assert.match(health, /authorize\(req, \{ requireRole: 'dev', enforceServerSide: true \}\)/);
  assert.match(health, /req\.method !== 'GET' && req\.method !== 'POST'/);
  assert.match(sync, /authorize\(req, \{ requireRole: "supervisor", enforceServerSide: true \}\)/);
  assert.match(panel, /functions\.invoke\("external-connections-sync"/);
  assert.doesNotMatch(panel, /rpc\("sync_external_connections_from_credentials"/);
});

test('migration fecha RPCs administrativas e acesso legado a documentos', () => {
  const migration = read('supabase/migrations/20260923110000_harden_internal_operations.sql');
  for (const signature of [
    'send_notification(uuid, text, text, text, text, text, jsonb)',
    'acquire_ai_quota(uuid, text, text)',
    'retry_failed_webhook_deliveries()',
    'sync_external_connections_from_credentials()',
    'sync_external_connections_from_credentials(text, text, uuid)',
    'generate_sicoob_performance_report(text, text)',
  ]) {
    assert.match(migration, new RegExp(`REVOKE ALL ON FUNCTION public\\.${signature.replace(/[()]/g, '\\$&')} FROM PUBLIC, anon, authenticated`));
  }
  assert.match(migration, /favorite_list_actor_mismatch/);
  assert.match(migration, /system_settings_supervisor_read/);
  assert.match(migration, /UPDATE storage\.buckets SET public = false WHERE id = 'order-documents'/);
  assert.match(migration, /LIKE '%''order-documents''%'/);
  assert.doesNotMatch(migration, /LIKE '%order-documents%'/);
});

test('cron de exportação usa Vault e não aponta para projeto legado', () => {
  const schedule = read('supabase/migrations/20260923111000_schedule_secure_export_worker.sql');
  assert.match(schedule, /cron\.unschedule\(jobid\)/);
  assert.match(schedule, /name = 'sicoob_project_url'/);
  assert.match(schedule, /name = 'sicoob_internal_function_secret'/);
  assert.match(schedule, /'x-sicoob-internal-secret', v_internal_secret/);
  assert.match(schedule, /SELECT public\.dispatch_sicoob_export_worker\(\)/);
  assert.match(schedule, /Worker de exportações não agendado: Vault ainda não configurado/);
  assert.ok(
    schedule.indexOf('length(COALESCE(v_internal_secret') < schedule.lastIndexOf('PERFORM cron.schedule('),
    'o cron só pode ser criado depois de validar os segredos do Vault',
  );
  assert.doesNotMatch(schedule, /bojgeppypmtormfjsyun|service_role_key/);
});

test('crons de conexões usam Vault e não mantêm credenciais no agendamento', () => {
  const migration = read('supabase/migrations/20260923140000_secure_legacy_connection_crons.sql');

  assert.match(migration, /public\.dispatch_sicoob_connections_auto_test\(\)/);
  assert.match(migration, /public\.dispatch_sicoob_external_db_keepalive\(\)/);
  assert.match(migration, /name = 'sicoob_project_url'/);
  assert.match(migration, /name = 'sicoob_internal_function_secret'/);
  assert.match(migration, /'x-sicoob-internal-secret', v_internal_secret/);
  assert.match(migration, /cron\.unschedule\(jobid\)/);
  assert.match(migration, /SELECT public\.dispatch_sicoob_connections_auto_test\(\)/);
  assert.match(migration, /SELECT public\.dispatch_sicoob_external_db_keepalive\(\)/);
  assert.doesNotMatch(migration, /nmojwpihnslkssljowjh|apikey|service_role_key|eyJ[a-zA-Z0-9_-]{20}/);
});

test('chamadores do webhook-dispatcher leem segredo dedicado do Vault antes da chamada', () => {
  const migration = read('supabase/migrations/20261029213000_secure_webhook_dispatcher_callers.sql');
  const dispatcher = read('supabase/functions/webhook-dispatcher/index.ts');
  const dispatcherContract = read('supabase/functions/_shared/webhook-dispatcher-contract.ts');
  const retryStart = migration.indexOf('CREATE OR REPLACE FUNCTION public.retry_failed_webhook_deliveries()');
  const trigger = migration.slice(0, retryStart);
  const retry = migration.slice(retryStart);

  assert.ok(retryStart > 0, 'a migration deve substituir os dois chamadores protegidos');
  assert.match(dispatcher, /requireInternalService\(req, "WEBHOOK_DISPATCHER_SECRET"\)/);
  // A forma do corpo saiu do `BodySchema` inline e virou especificação
  // declarativa em `_shared/edge-contracts.ts`, de onde a edge monta o schema e
  // a suíte de contrato gera os casos. As garantias são as mesmas; o que mudou
  // é onde elas estão escritas.
  const contratos = read('supabase/functions/_shared/edge-contracts.ts');
  assert.match(
    contratos,
    /\{ name: "target_webhook_id", kind: "uuid", required: false \}/,
    'target_webhook_id deve continuar exigindo uuid',
  );
  assert.match(
    contratos,
    /\{ name: "retry_after_attempt", kind: "int", required: false, min: 0, max: 4 \}/,
    'retry_after_attempt deve continuar preso à faixa 0..4',
  );
  assert.match(dispatcher, /validateWebhookDispatchModes\(contrato\.data\)/);
  assert.match(dispatcherContract, /hasRetryTarget !== hasRetryAttempt/);
  assert.match(dispatcherContract, /Retry, teste e replay são modos exclusivos/);
  assert.match(dispatcher, /hooksQuery = hooksQuery\.eq\("id", target_webhook_id\)\.eq\("active", true\)/);
  assert.match(dispatcher, /let attempt = retry_after_attempt \?\? 0/);
  assert.match(read('docs/secrets.md'), /`WEBHOOK_DISPATCHER_SECRET`[\s\S]*`webhook_dispatcher_secret`/);
  for (const [name, source, call] of [
    ['trigger', trigger, 'extensions.http_post('],
    ['retry', retry, 'extensions.http_post('],
  ]) {
    assert.match(source, /name = 'sicoob_project_url'/, `${name} deve ler a URL do Vault`);
    assert.match(source, /name = 'webhook_dispatcher_secret'/, `${name} deve ler o segredo dedicado do Vault`);
    assert.match(source, /'x-sicoob-internal-secret', v_dispatcher_secret/, `${name} deve enviar o cabeçalho interno`);
    assert.ok(source.indexOf('length(COALESCE(v_dispatcher_secret') < source.indexOf(call), `${name} deve validar configuração antes da chamada HTTP`);
  }

  assert.match(migration, /REVOKE ALL ON FUNCTION public\.retry_failed_webhook_deliveries\(\)[\s\S]*FROM PUBLIC, anon, authenticated/);
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.dispatch_quote_webhook_event\(\)[\s\S]*FROM PUBLIC, anon, authenticated/);
  assert.match(retry, /extensions\.http_post\(/, 'retry deve usar o schema onde pg_net é instalado pelo histórico');
  assert.doesNotMatch(retry, /net\.http_post\(/, 'retry não deve depender do schema net');
  assert.match(retry, /'target_webhook_id', rec\.webhook_id/);
  assert.match(retry, /'retry_after_attempt', rec\.attempt/);
  assert.match(retry, /pg_try_advisory_xact_lock\(20261029, 213000\)/);
  assert.match(retry, /source = 'retry_claim'/);
  assert.ok(retry.indexOf('INSERT INTO public.webhook_retry_claims') < retry.indexOf('PERFORM extensions.http_post'));
  assert.match(retry, /'skipped_active_lease', v_skipped_active_lease/);
  assert.match(retry, /'skipped_max_attempts', v_skipped_max_attempts/);
  assert.match(retry, /'enqueue_errors', v_enqueue_errors/);
  assert.match(retry, /v_retried := v_retried \+ 1/);
  assert.match(migration, /DELETE FROM public\.webhook_retry_claims[\s\S]*claimed_at < now\(\) - interval '90 days'/);
  assert.doesNotMatch(migration, /Authorization|service_role_key|https:\/\/[a-z0-9-]+\.supabase\.co/i);
});

test('sync de conexões e favoritos respeitam a hierarquia e concorrência', () => {
  const fix = read('supabase/migrations/20260923112000_fix_connection_sync_and_favorites.sql');
  assert.match(fix, /role IN \('dev', 'supervisor', 'admin', 'manager'\)/);
  assert.match(fix, /is_supervisor_or_above\(auth\.uid\(\)\)/);
  assert.match(fix, /ON CONFLICT \(user_id\) WHERE is_default DO NOTHING/);
  assert.match(fix, /SET search_path = pg_catalog, public/);
});

test('correções P0 isolam documentos, corrigem a sincronização e reservam exportações', () => {
  const migration = read('supabase/migrations/20260923130000_secure_sicoob_documents_and_exports.sql');
  const worker = read('supabase/functions/process-batch-export/index.ts');
  const dialog = read('src/components/orders/BatchExportDialog.tsx');

  for (const policy of [
    'sicoob_shipment_read_in_order_scope',
    'sicoob_invoices_read_in_order_scope',
    'sicoob_payments_read_in_order_scope',
    'sicoob_artwork_read_in_order_scope',
    'sicoob_order_documents_read_in_order_scope',
  ]) {
    assert.match(migration, new RegExp(`DROP POLICY IF EXISTS "${policy}"`));
  }
  assert.match(migration, /sicoob_current_actor_can_read_order\(order_id\)/);
  assert.match(migration, /split_part\(name, '\/', 1\)::uuid/);
  assert.match(migration, /user_id ASC/);
  assert.doesNotMatch(migration, /FROM public\.user_roles[\s\S]{0,250}created_at ASC/);
  assert.match(migration, /FOR UPDATE SKIP LOCKED/);
  assert.match(migration, /split_part\(name, '\/', 1\) = auth\.uid\(\)::text/);
  assert.match(worker, /claim_sicoob_export_jobs/);
  assert.match(worker, /enqueue_due_sicoob_scheduled_exports/);
  assert.match(dialog, /createSignedUrl/);
  assert.doesNotMatch(worker, /getPublicUrl/);
  assert.match(worker, /application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet/);
  assert.match(worker, /application\/pdf/);
});

test('toda funcao chamada por cron com segredo interno dispensa JWT no gateway', () => {
  // O gateway do Supabase aplica `verify_jwt = true` por padrao. Um
  // `net.http_post` de cron manda `x-sicoob-internal-secret`, nao `Authorization`,
  // entao o handler nunca e alcancado: o gateway responde 401
  // `UNAUTHORIZED_NO_AUTH_HEADER`. Foi o que aconteceu com
  // `dispatch-notification-queue` -- 72 respostas 401 em 6h, uma a cada 5 min.
  const config = read('supabase/config.toml');
  const blocos = new Map();
  for (const bloco of config.split(/^\[/m)) {
    const cabecalho = bloco.split('\n')[0];
    if (cabecalho.startsWith('functions.')) {
      const nome = cabecalho.replace('functions.', '').replace(']', '').trim();
      blocos.set(nome, bloco);
    }
  }

  const despachantes = [];
  // Descobre pelo codigo quais funcoes validam o segredo interno.
  const migracoes = readDiretorio('supabase/migrations').filter((f) => f.endsWith('.sql'));
  for (const arquivo of migracoes) {
    const sql = read(`supabase/migrations/${arquivo}`);
    for (const [, rota] of sql.matchAll(/\/functions\/v1\/([a-z0-9-]+)/g)) {
      if (!sql.includes('x-sicoob-internal-secret')) continue;
      despachantes.push(rota);
    }
  }

  assert.ok(despachantes.length > 0, 'deve haver ao menos um despachante de cron no repositorio');
  // A migration e imutavel: ela continua citando funcoes que ja sairam do codigo
  // (bitrix-sync, trocada pelo CRM nativo). So a funcao existente precisa do bloco.
  const existentes = new Set(readDiretorio('supabase/functions'));
  const vigentes = new Set(despachantes.filter((rota) => existentes.has(rota)));
  assert.ok(vigentes.size > 0, 'deve haver ao menos um despachante com funcao no codigo');
  for (const rota of vigentes) {
    const bloco = blocos.get(rota);
    assert.ok(
      bloco !== undefined,
      `${rota} e chamada por cron com segredo interno e precisa de bloco [functions.${rota}] no config.toml`,
    );
    assert.match(
      bloco,
      /verify_jwt\s*=\s*false/,
      `${rota} e chamada por cron sem Authorization; sem verify_jwt = false o gateway recusa com 401`,
    );
  }
});
