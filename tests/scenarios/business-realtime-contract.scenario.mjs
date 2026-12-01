import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const migration = readFileSync(
  'supabase/migrations/20261118130100_enable_scoped_business_realtime.sql',
  'utf8',
);
const service = readFileSync('src/services/sicoob/commonService.ts', 'utf8');
// 01/12/2026: integration_credentials saiu da publicação porque a linha inteira
// (REPLICA IDENTITY FULL) levava secret_value em texto puro ao navegador.
const removeCredenciais = readFileSync(
  'supabase/migrations/20261201125000_remover_credenciais_do_realtime.sql',
  'utf8',
);

const expectedTables = [
  'custom_kits',
  'device_login_notifications',
  'discount_approval_requests',
  'integration_credentials',
  'kit_comments',
  'login_attempts',
  'notifications',
  'orders',
  'product_views',
  'quotes',
  'search_analytics',
  'sicoob_orders',
];

/** Inventário vigente: as 12 originais menos integration_credentials. */
const currentTables = expectedTables.filter((t) => t !== 'integration_credentials');

test('Realtime publica somente o inventário assinado após validar RLS', () => {
  for (const table of expectedTables) assert.match(migration, new RegExp(`'${table}'`));
  assert.match(migration, /c\.relrowsecurity/);
  assert.match(migration, /p\.polcmd IN \('r', '\*'\)/);
  assert.match(migration, /NOT puballtables/);
});

test('migration de 01/12 retira integration_credentials da publicação', () => {
  assert.match(
    removeCredenciais,
    /ALTER PUBLICATION supabase_realtime DROP TABLE public\.integration_credentials/,
  );
  assert.match(
    removeCredenciais,
    /ALTER TABLE public\.integration_credentials REPLICA IDENTITY DEFAULT/,
  );
  assert.match(removeCredenciais, /Contrato invalido: integration_credentials continua publicada/);
});

test('monitor recriado audita as 11 tabelas que seguem publicadas', () => {
  const start = removeCredenciais.indexOf(
    'CREATE OR REPLACE FUNCTION public.notify_hardening_regression()',
  );
  const end = removeCredenciais.indexOf('DO $contract$', start);
  assert.ok(start > -1 && end > start, 'monitor recriado não encontrado na migration nova');
  const monitor = removeCredenciais.slice(start, end);

  for (const table of currentTables) assert.match(monitor, new RegExp(`'${table}'`));
  assert.doesNotMatch(monitor, /'integration_credentials'/);
  assert.match(monitor, /publication_table\.tablename IS NULL/);
  assert.match(monitor, /'ok', false/);
});

test('monitor de 18/11 auditava as 12 tabelas publicadas na época', () => {
  const monitorStart = migration.indexOf(
    'CREATE OR REPLACE FUNCTION public.notify_hardening_regression()',
  );
  const monitorEnd = migration.indexOf('DO $assert$', monitorStart);
  const monitor = migration.slice(monitorStart, monitorEnd);

  for (const table of expectedTables) assert.match(monitor, new RegExp(`'${table}'`));
  assert.doesNotMatch(monitor, /'kit_variants'/);
  assert.match(monitor, /publication_table\.tablename IS NULL/);
  assert.match(monitor, /'ok', false/);
});

test('tentativas de login ficam visíveis somente ao próprio usuário', () => {
  assert.match(migration, /CREATE POLICY user_read_own_login_attempts/);
  assert.match(migration, /USING \(user_id = \(SELECT auth\.uid\(\)\)\)/);
});

test('cada montagem do Kanban recebe um canal exclusivo', () => {
  assert.match(service, /sicoob-orders-realtime:\$\{crypto\.randomUUID\(\)\}/);
  assert.doesNotMatch(service, /\.channel\('sicoob-orders-realtime'\)/);
});
