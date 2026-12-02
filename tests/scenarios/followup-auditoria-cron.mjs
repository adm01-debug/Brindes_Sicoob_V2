// EDG-41 (fatia final): contrato do agendamento das duas rotinas que persistem
// resultado, e registro de por que as outras quatro ficaram fora.
//
// Medição em produção (`cfmzkthhgliqelozlmwu`, 01/12/2026): `cron.job` tinha 21
// jobs e nenhum chamava quote-followup-reminders ou ownership-audit; as duas
// respondiam ao ping (publicadas e paradas). Este arquivo trava o contrato para
// que o agendamento não se perca numa recriação de migration.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const MIGRATION = 'supabase/migrations/20261202013000_agenda_followup_e_auditoria_de_dono.sql';
const migration = readFileSync(MIGRATION, 'utf8');

const AGENDADAS = [
  { edge: 'quote-followup-reminders', job: 'sicoob-quote-followup', fn: 'dispatch_sicoob_quote_followup' },
  { edge: 'ownership-audit', job: 'sicoob-ownership-audit', fn: 'dispatch_sicoob_ownership_audit' },
];

// As que NÃO entram, com o motivo que a própria migration documenta.
const FORA = [
  ['process-queue', /cleanup_old_notifications/],
  ['process-scheduled-reports', /send-scheduled-reports/],
  ['send-digest', /notification_digests/],
  ['monthly-health-report', /nao grava em tabela nenhuma|descarta o/],
];

test('cada rotina agendada tem job, despachante e endpoint próprios', () => {
  for (const { edge, job, fn } of AGENDADAS) {
    assert.match(migration, new RegExp(`cron\\.schedule\\(\\s*'${job}'`), `job de ${edge} ausente`);
    assert.match(migration, new RegExp(`SELECT public\\.${fn}\\(\\);`), `comando do job de ${edge} ausente`);
    assert.match(migration, new RegExp(`/functions/v1/${edge}`), `endpoint de ${edge} ausente`);
  }
});

test('as quatro rotinas descartadas estão justificadas no corpo da migration', () => {
  for (const [edge, motivo] of FORA) {
    assert.ok(migration.includes(edge), `${edge} precisa aparecer com o motivo de ficar fora`);
    assert.match(migration, motivo, `motivo de ${edge} não está registrado`);
    assert.ok(
      !new RegExp(`/functions/v1/${edge}`).test(migration),
      `${edge} foi descartada mas a migration a agenda`,
    );
  }
});

test('nenhum job embute URL ou segredo: ambos vêm do Vault', () => {
  assert.match(migration, /name = 'sicoob_project_url'/);
  assert.match(migration, /name = 'sicoob_internal_function_secret'/);
  assert.match(migration, /x-sicoob-internal-secret/);
  assert.doesNotMatch(migration, /eyJhbGciOi/, 'nenhum JWT literal');
  assert.doesNotMatch(migration, /apikey/, 'nenhuma chave no corpo do job');
});

test('Vault ausente é WARNING, não exceção: o cron não entra em loop de erro', () => {
  const avisos = migration.match(/RAISE WARNING/g) ?? [];
  assert.equal(avisos.length, AGENDADAS.length, 'cada despachante precisa do próprio WARNING');
  assert.match(migration, /RETURN NULL;/);
});

test('despachantes são SECURITY DEFINER com EXECUTE restrito ao service_role', () => {
  for (const { fn } of AGENDADAS) {
    for (const papel of ['PUBLIC', 'anon', 'authenticated']) {
      assert.match(
        migration,
        new RegExp(`REVOKE ALL ON FUNCTION public\\.${fn}\\(\\) FROM ${papel}`),
        `${papel} precisa perder EXECUTE em ${fn}`,
      );
    }
    assert.match(migration, new RegExp(`GRANT EXECUTE ON FUNCTION public\\.${fn}\\(\\) TO service_role`));

    // SECURITY DEFINER dentro do corpo da própria função, não só no comentário.
    const inicio = migration.indexOf(`CREATE OR REPLACE FUNCTION public.${fn}()`);
    assert.notEqual(inicio, -1, `definição de ${fn} ausente`);
    const corpo = migration.slice(inicio, migration.indexOf('$function$;', inicio));
    assert.match(corpo, /SECURITY DEFINER/, `${fn} precisa ser SECURITY DEFINER`);
    assert.match(corpo, /SET search_path = pg_catalog, public, vault, net/, `${fn} precisa fixar search_path`);
  }
});

test('o agendamento é idempotente e aborta se os dois jobs não ficarem registrados', () => {
  assert.match(migration, /cron\.unschedule\(jobid\)[\s\S]*'sicoob-quote-followup', 'sicoob-ownership-audit'/);
  assert.match(migration, /RAISE EXCEPTION 'Os dois jobs de EDG-41 nao foram agendados/);
});

test('a reversão está documentada no corpo da migration', () => {
  for (const { job, fn } of AGENDADAS) {
    assert.match(migration, new RegExp(`SELECT cron\\.unschedule\\('${job}'\\);`));
    assert.match(migration, new RegExp(`DROP FUNCTION IF EXISTS public\\.${fn}\\(\\);`));
  }
});

test('as duas edges estão na allowlist de publicação', async () => {
  const { requiredFunctions } = await import('../../scripts/ci/verify-supabase-functions-published.mjs');
  for (const { edge } of AGENDADAS) {
    assert.ok(requiredFunctions.includes(edge), `${edge} fora da allowlist de publicação`);
  }
});

test('a migration está na allowlist de aplicação', async () => {
  const { loadAuthorizedTargets } = await import('../../scripts/db/apply-sicoob-migrations.mjs');
  // A versão é derivada do nome do arquivo, e não pode colidir com outra já no
  // ledger: `20261201230000` foi ocupado em produção por
  // `pin_search_path_helpers_notificacao` (outra PR, mergeada antes desta), e o
  // aplicador pula a versão que já está no ledger — os dois jobs de pg_cron
  // nunca seriam criados, em silêncio. Daí o 20261202013000.
  const versao = MIGRATION.split('/').at(-1).split('_')[0];
  const alvo = loadAuthorizedTargets().find((t) => t.version === versao);
  assert.ok(alvo, 'migration fora da allowlist nunca é aplicada');
  assert.equal(alvo.file, MIGRATION);

  const colisao = loadAuthorizedTargets().filter((t) => t.version === versao);
  assert.equal(colisao.length, 1, 'duas migrations com a mesma versão: a segunda é ignorada');
});
