import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  collectLocalMigrations,
  compareLedger,
  comparePendingBaseline,
  formatLedgerError,
  normalizedSql,
} from '../../scripts/db/check-migration-ledger-drift.mjs';

test('diagnóstico do ledger preserva causa e remove credenciais', () => {
  const detail = formatLedgerError(
    new Error('HTTP 401 Authorization: Bearer secret-value SUPABASE_ACCESS_TOKEN=private-value'),
  );
  assert.match(detail, /HTTP 401/);
  assert.doesNotMatch(detail, /secret-value|private-value/);
  assert.match(detail, /redigido/);
});

// PR #187: o log deste gate vai para o Actions de um repositório PÚBLICO
// (.github/workflows/migration-ledger-drift.yml). Cada vetor abaixo passava sem
// redação antes de 18/12/2026 — 7 dos 9 vazavam.
const VETORES_DE_SEGREDO = [
  ['URL de Postgres com senha', 'connect failed postgresql://user:senha@db.example/db', /senha|user:/],
  ['chave Supabase em service_role_key', 'payload service_role_key=sb_secret_teste', /sb_secret_teste/],
  ['JWT', 'jwt eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc-def_123', /eyJhbGciOiJIUzI1NiJ9/],
  ['credencial em Basic', 'header Basic dXNlcjpwYXNz= ao conectar', /dXNlcjpwYXNz/],
  ['token pessoal sbp_', 'token pessoal sbp_0123456789abcdef0123', /sbp_0123456789abcdef0123/],
  ['password e apikey em JSON', '{"password": "minha-senha", "apikey":"abc123"}', /minha-senha|abc123/],
  [
    'chave na query string',
    'fetch https://exemplo.supabase.co/rest/v1/x?apikey=sb_secret_vazado',
    /sb_secret_vazado/,
  ],
  ['segredo depois de quebra de linha', 'erro em\nduas linhas com secret=xyz', /xyz/],
];

for (const [nome, entrada, proibido] of VETORES_DE_SEGREDO) {
  test(`diagnóstico do ledger redige ${nome}`, () => {
    const detail = formatLedgerError(new Error(entrada));
    assert.doesNotMatch(detail, proibido);
    assert.match(detail, /redigid[ao]/);
  });
}

test('diagnóstico do ledger nunca devolve mais de uma linha', () => {
  const detail = formatLedgerError(new Error('linha um\nlinha dois\tcom tab'));
  assert.doesNotMatch(detail, /[\r\n\t]/);
  assert.match(detail, /linha um linha dois com tab/);
});

test('diagnóstico do ledger aceita erro que não é Error', () => {
  assert.equal(formatLedgerError(null), '');
  assert.equal(formatLedgerError('falha simples'), 'falha simples');
});

test('compara oito dígitos, conteúdo e ausência nas duas direções', () => {
  const root = mkdtempSync(join(tmpdir(), 'sicoob-ledger-'));
  try {
    mkdirSync(join(root, 'supabase/migrations'), { recursive: true });
    writeFileSync(
      join(root, 'supabase/migrations/20260102_exemplo.sql'),
      '-- introdução\nSELECT 1;',
    );
    writeFileSync(join(root, 'supabase/migrations/003_pendente.sql'), 'SELECT 2;');
    const files = collectLocalMigrations(root);
    assert.equal(files.length, 2);
    const ledger = [
      { version: '20260102', name: 'exemplo', statements: ['SELECT 1'] },
      { version: '999', name: 'sem_fonte', statements: ['SELECT 1'] },
    ];
    assert.deepEqual(
      new Set(compareLedger(files, ledger).map((r) => r.status)),
      new Set(['alinhada', 'remota_sem_arquivo', 'local_sem_ledger']),
    );
    ledger[0].statements = ['SELECT 9'];
    assert.equal(compareLedger(files, ledger)[0].status, 'conteudo_divergente');
    delete ledger[0].statements;
    assert.equal(compareLedger(files, ledger)[0].status, 'conteudo_nao_verificado');
    // O ledger real devolve text[] vazio (`{}`), não undefined: é o mesmo caso.
    ledger[0].statements = [];
    assert.equal(compareLedger(files, ledger)[0].status, 'conteudo_nao_verificado');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test('uma versão ativa duplicada bloqueia mesmo sem aplicação', () => {
  assert(
    compareLedger([{ version: '001' }, { version: '001' }], []).some(
      (r) => r.status === 'versao_ativa_duplicada',
    ),
  );
});

test('aceita marcador criptográfico do executor allowlisted', () => {
  const sql = 'select 1;';
  const sha256 = createHash('sha256').update(sql).digest('hex');
  const files = [
    {
      version: '001',
      name: 'teste',
      path: 'supabase/migrations/001_teste.sql',
      archived: false,
      sha256,
      normalized_sha256: createHash('sha256').update(normalizedSql(sql)).digest('hex'),
    },
  ];
  const ledger = [
    {
      version: '001',
      name: 'teste',
      statements: [`sha256:${sha256}; executor:allowlisted-management-api`],
    },
  ];

  assert.equal(compareLedger(files, ledger)[0].status, 'alinhada');
  ledger[0].statements = [`sha256:${'0'.repeat(64)}; executor:allowlisted-management-api`];
  assert.equal(compareLedger(files, ledger)[0].status, 'conteudo_divergente');
});

test('baseline aceita passivo idêntico e bloqueia deriva ou remoção sem reconciliação', () => {
  const known = {
    version: '001',
    status: 'local_sem_ledger',
    path: 'supabase/migrations/001_known.sql',
    local_sha256: 'hash-a',
  };
  const unchanged = comparePendingBaseline([known], [known]);
  assert.equal(unchanged.unexpected.length, 0);
  assert.equal(unchanged.invalid_resolutions.length, 0);

  const changed = comparePendingBaseline([{ ...known, local_sha256: 'hash-b' }], [known]);
  assert.equal(changed.unexpected.length, 1);
  assert.equal(changed.invalid_resolutions.length, 1);

  const deleted = comparePendingBaseline([], [known]);
  assert.equal(deleted.unexpected.length, 0);
  assert.equal(deleted.invalid_resolutions.length, 1);
});

test('baseline aceita somente resolução para estado reconciliado', () => {
  const known = { version: '001', status: 'nome_divergente', path: 'migration.sql' };
  const aligned = comparePendingBaseline(
    [{ version: '001', status: 'alinhada', path: 'migration.sql' }],
    [known],
  );
  assert.equal(aligned.unexpected.length, 0);
  assert.equal(aligned.invalid_resolutions.length, 0);
  assert.equal(aligned.resolved.length, 1);
});

test('arquivada_sem_ledger registrada no baseline fica estável (nem deriva nem resolvida falsa)', () => {
  const archived = {
    version: '001',
    status: 'arquivada_sem_ledger',
    path: 'supabase/migrations_archive/2026-09/001_known.sql',
    archived: true,
  };
  const out = comparePendingBaseline([archived], [archived]);
  assert.equal(out.unexpected.length, 0);
  assert.equal(out.invalid_resolutions.length, 0);
  assert.equal(out.resolved.length, 0);

  const withoutFingerprint = comparePendingBaseline([archived], []);
  assert.equal(withoutFingerprint.invalid_resolutions.length, 0);
  assert.equal(withoutFingerprint.pending.length, 0);
});
