// EDG-41 (fatia dos watchers de preço): contrato do agendamento.
//
// Medição que originou a migration (produção `cfmzkthhgliqelozlmwu`, 01/12/2026):
// `cron.job` tinha 21 jobs e nenhum chamava collections-watcher,
// favorites-watcher ou comparison-price-watcher; as três respondiam ao ping
// (publicadas) e nunca eram executadas. Este arquivo trava o contrato para que
// o agendamento não se perca de novo numa recriação de migration.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const MIGRATION = 'supabase/migrations/20261201220000_agenda_watchers_de_preco.sql';
const migration = readFileSync(MIGRATION, 'utf8');
const WATCHERS = ['comparison-price-watcher', 'favorites-watcher', 'collections-watcher'];

test('existe um job de cron apontando para o despachante dos watchers', () => {
  assert.match(migration, /cron\.schedule\(\s*'sicoob-price-watchers'/);
  assert.match(migration, /SELECT public\.dispatch_sicoob_price_watchers\(\);/);
});

test('o despachante chama as três edges, e a que grava price_history vem primeiro', () => {
  for (const watcher of WATCHERS) {
    assert.ok(
      migration.includes(`'${watcher}'`),
      `${watcher} ficou fora do despachante e continuaria sem execução`,
    );
  }
  const ordem = WATCHERS.map((w) => migration.indexOf(`'${w}'`));
  assert.ok(
    ordem[0] < ordem[1] && ordem[0] < ordem[2],
    'comparison-price-watcher grava o ponto do dia em price_history e precisa rodar antes dos que comparam preço',
  );
  assert.match(migration, /\/functions\/v1\/' \|\| v_edge/);
});

test('o job não embute URL nem segredo: ambos vêm do Vault', () => {
  assert.match(migration, /FROM vault\.decrypted_secrets/);
  assert.match(migration, /name = 'sicoob_project_url'/);
  assert.match(migration, /name = 'sicoob_internal_function_secret'/);
  assert.match(migration, /x-sicoob-internal-secret/);
  assert.doesNotMatch(migration, /eyJhbGciOi/, 'nenhum JWT literal no job');
  assert.doesNotMatch(migration, /apikey/, 'nenhuma chave no corpo do job');
});

test('Vault ausente é WARNING, não exceção: o cron não entra em loop de erro', () => {
  assert.match(migration, /RAISE WARNING 'Watchers de preco nao configurados no Vault'/);
  assert.match(migration, /RETURN 0;/);
});

test('o despachante é SECURITY DEFINER com EXECUTE restrito ao service_role', () => {
  assert.match(migration, /SECURITY DEFINER/);
  for (const papel of ['PUBLIC', 'anon', 'authenticated']) {
    assert.match(
      migration,
      new RegExp(`REVOKE ALL ON FUNCTION public\\.dispatch_sicoob_price_watchers\\(\\) FROM ${papel}`),
      `${papel} precisa perder EXECUTE no despachante`,
    );
  }
  assert.match(
    migration,
    /GRANT EXECUTE ON FUNCTION public\.dispatch_sicoob_price_watchers\(\) TO service_role/,
  );
});

test('o agendamento é idempotente e aborta se o job não ficar registrado', () => {
  assert.match(migration, /cron\.unschedule\(jobid\)[\s\S]*jobname = 'sicoob-price-watchers'/);
  assert.match(migration, /RAISE EXCEPTION 'Job sicoob-price-watchers nao foi agendado/);
});

test('a reversão está documentada no corpo da migration', () => {
  assert.match(migration, /SELECT cron\.unschedule\('sicoob-price-watchers'\);/);
  assert.match(migration, /DROP FUNCTION IF EXISTS public\.dispatch_sicoob_price_watchers\(\);/);
});

test('as três edges estão na allowlist de publicação: sem isso o cron chama código antigo', async () => {
  const { requiredFunctions } = await import('../../scripts/ci/verify-supabase-functions-published.mjs');
  for (const watcher of WATCHERS) {
    assert.ok(
      requiredFunctions.includes(watcher),
      `${watcher} fora da allowlist de publicação: o agendamento bateria na versão publicada antiga`,
    );
  }
});

test('a migration está na allowlist de aplicação', async () => {
  const { loadAuthorizedTargets } = await import('../../scripts/db/apply-sicoob-migrations.mjs');
  const alvo = loadAuthorizedTargets().find((t) => t.version === '20261201220000');
  assert.ok(alvo, 'migration fora da allowlist nunca é aplicada no banco');
  assert.equal(alvo.file, MIGRATION);
});
