#!/usr/bin/env node
// PLC-27/QA-65: prova de restauração do banco canônico.
//
// Faz dump lógico com hash, restaura num Postgres descartável de mesma major e
// compara a contagem de linhas de todas as tabelas de `public`. Nunca escreve no
// banco de origem. O dump contém dado de produção: é apagado no fim por padrão e
// o relatório publica apenas contagens agregadas.
//
// Uso:
//   SUPABASE_DB_URL='postgresql://...' node scripts/db/test-restore.mjs [--keep-dump]
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Alimentadas por cron/worker durante o teste: mudam entre o dump e a leitura.
// Divergência aqui não é perda de dado.
const VOLATILE_TABLES = new Set([
  'health_probe_runs',
  'sicoob_approval_worker_dispatches',
  // telemetria: insert contínuo de web vitals e relatório de erro enquanto o teste roda
  'telemetry_events',
]);

// A comparação usa chave qualificada (schema.tabela); o conjunto guarda o nome curto.
const volatile = (key) => VOLATILE_TABLES.has(key.includes('.') ? key.split('.')[1] : key);

const SUPABASE_ROLES = [
  ['anon', 'NOLOGIN'],
  ['authenticated', 'NOLOGIN'],
  ['service_role', 'NOLOGIN BYPASSRLS'],
  ['supabase_admin', 'NOLOGIN'],
  ['supabase_auth_admin', 'NOLOGIN'],
  ['supabase_storage_admin', 'NOLOGIN'],
  ['authenticator', 'NOLOGIN'],
  ['supabase_read_only_user', 'NOLOGIN'],
  ['supabase_realtime_admin', 'NOLOGIN'],
  ['supabase_replication_admin', 'NOLOGIN'],
  ['dashboard_user', 'NOLOGIN'],
  ['pgsodium_keyholder', 'NOLOGIN'],
  ['pgsodium_keyiduser', 'NOLOGIN'],
  ['pgsodium_keymaker', 'NOLOGIN'],
];

const COUNT_QUERY =
  "select table_schema||'.'||table_name||'|'||(xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', table_schema, table_name), false, true, '')))[1]::text " +
  "from information_schema.tables where table_schema in ('public','auth','storage') and table_type='BASE TABLE' order by 1;";

function docker(args, options = {}) {
  const result = spawnSync('docker', args, { encoding: 'utf8', ...options });
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || '').trim().split('\n').slice(-3).join(' | ');
    throw new Error(`docker ${args[0]} falhou (exit ${result.status}): ${detail}`);
  }
  return result.stdout ?? '';
}

// Credenciais do banco via env do container temporário: nunca em argv.
//
// `PGHOSTADDR` + `hostaddr` do libpq forçam IPv4 quando o host tem registro
// duplo. O pooler do Supabase publica AAAA além de A, e o container do GitHub
// Actions não tem rota IPv6: sem isto o `psql` resolve para `2600:...` e morre
// com "Network unreachable" antes de tentar o IPv4 (prova-de-restore de
// 25/12/2026). O nome fica em `PGHOST` para manter o SNI/TLS.
const ipv4Cache = new Map();

// `--hostaddr` é o que o libpq usa para conectar; `--host` continua valendo para
// SNI/TLS. Resolver A dentro do PRÓPRIO container é o único jeito de garantir
// que o endereço escolhido é alcançável de onde a conexão sai: o pooler do
// Supabase publica AAAA além de A e o container do Actions não tem rota IPv6,
// então o libpq pega o IPv6 e morre em "Network unreachable" sem tentar o IPv4
// (prova-de-restore de 25/12/2026). Se o container não tiver getent, a lista
// volta vazia e o libpq decide sozinho — nunca piora o que já era.
function resolverIpv4(image, host) {
  const chave = `${image}::${host}`;
  if (ipv4Cache.has(chave)) return ipv4Cache.get(chave);
  let achado = null;
  const r = spawnSync('docker', ['run', '--rm', '--entrypoint', 'getent', image, 'ahostsv4', host], {
    encoding: 'utf8',
  });
  if (r.status === 0 && r.stdout) {
    for (const linha of r.stdout.split(/\r?\n/)) {
      const ip = linha.trim().split(/\s+/)[0];
      if (/^\d+(\.\d+){3}$/.test(ip)) { achado = ip; break; }
    }
  }
  ipv4Cache.set(chave, achado);
  return achado;
}

function pgEnv(url, image) {
  const parsed = new URL(url);
  const env = ['-e', `PGHOST=${parsed.hostname}`, '-e', `PGPORT=${parsed.port || '5432'}`];
  if (parsed.hostname.includes('.') && !/^\d+(\.\d+){3}$/.test(parsed.hostname)) {
    if (image) {
      const v4 = resolverIpv4(image, parsed.hostname);
      if (v4) env.push('-e', `PGHOSTADDR=${v4}`);
    }
  }
  env.push('-e', `PGUSER=${decodeURIComponent(parsed.username)}`);
  env.push('-e', `PGPASSWORD=${decodeURIComponent(parsed.password)}`);
  env.push('-e', `PGDATABASE=${parsed.pathname.replace(/^\//, '') || 'postgres'}`);
  return env;
}

function psqlOnSource(image, url, sql) {
  return docker(['run', '--rm', ...pgEnv(url, image), image, 'psql', '-tA', '-c', sql]);
}

function serverMajor(url) {
  const out = psqlOnSource('postgres:17-alpine', url, 'show server_version;');
  const major = out.trim().split('.')[0];
  if (!/^\d+$/.test(major)) throw new Error(`versão de servidor inesperada: ${out.trim()}`);
  return major;
}

function dumpDatabase(url, image, dir) {
  docker(['run', '--rm', ...pgEnv(url, image), '-v', `${dir}:/out`, image, 'pg_dump', '-Fc', '-f', '/out/prod.dump']);
  return join(dir, 'prod.dump');
}

function hashFile(file) {
  return new Promise((resolve, reject) => {
    const digest = createHash('sha256');
    createReadStream(file)
      .on('data', (chunk) => digest.update(chunk))
      .on('error', reject)
      .on('end', () => resolve(digest.digest('hex')));
  });
}

// O entrypoint do Postgres sobe um servidor temporário e o desliga em seguida; pg_isready
// acerta esse servidor e o restore morre com "the database system is shutting down".
// Só consideramos pronto quando a consulta real passa três vezes seguidas.
function waitForPostgres(container) {
  let consecutivas = 0;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const probe = spawnSync(
      'docker',
      ['exec', container, 'psql', '-U', 'postgres', '-d', 't', '-tAc', 'select 1'],
      { encoding: 'utf8' },
    );
    consecutivas = probe.status === 0 && probe.stdout.trim() === '1' ? consecutivas + 1 : 0;
    if (consecutivas >= 3) return;
    spawnSync('sleep', ['2']);
  }
  throw new Error('o Postgres descartável não ficou pronto');
}

function prepareContainer(container, image, dir) {
  spawnSync('docker', ['rm', '-f', container], { encoding: 'utf8' });
  docker(['run', '-d', '--name', container, '-e', 'POSTGRES_PASSWORD=x', '-e', 'POSTGRES_DB=t', '-v', `${dir}:/dump`, image]);
  waitForPostgres(container);
  const sql = SUPABASE_ROLES.map(
    ([role, attributes]) => `DO $$ BEGIN CREATE ROLE ${role} ${attributes}; EXCEPTION WHEN duplicate_object THEN NULL; END $$;`,
  ).join('\n');
  spawnSync('docker', ['exec', '-i', container, 'psql', '-U', 'postgres', '-d', 't', '-q'], { input: sql, encoding: 'utf8' });
}

// O dump é lido de dentro do container: canalizar 24 MB por stdin não é confiável.
function restoreDump(container) {
  const result = spawnSync(
    'docker',
    ['exec', container, 'pg_restore', '-U', 'postgres', '-d', 't', '--no-owner', '--no-privileges', '--no-comments', '/dump/prod.dump'],
    { encoding: 'utf8' },
  );
  const stderr = result.stderr || '';
  if (result.status !== 0 && result.status !== 1) {
    throw new Error(`pg_restore falhou (exit ${result.status}): ${stderr.slice(-400)}`);
  }
  const errors = stderr.split('\n').filter((line) => line.includes('pg_restore: error:'));
  const restoredTables = Number(
    docker(['exec', container, 'psql', '-U', 'postgres', '-d', 't', '-tA', '-c',
      "select count(*) from information_schema.tables where table_schema='public'"]).trim(),
  );
  // pg_restore pode abortar no meio e ainda assim sair com 1: restore parcial não é prova.
  if (!Number.isFinite(restoredTables) || restoredTables === 0) {
    const sample = errors.slice(0, 5).join('\n') || stderr.slice(-400);
    throw new Error(`restore parcial: nenhuma tabela em public (exit ${result.status})\n${sample}`);
  }
  return errors;
}

function collectCounts(raw, label) {
  const counts = new Map();
  for (const line of raw.split('\n')) {
    const [table, value] = line.trim().split('|');
    if (table && value && /^\d+$/.test(value)) counts.set(table, Number(value));
  }
  if (counts.size === 0) throw new Error(`nenhuma contagem lida de ${label}`);
  return counts;
}

function compare(source, restored) {
  const diffs = [];
  for (const [table, count] of source) {
    const other = restored.get(table);
    if (other === undefined) diffs.push({ table, source: count, restored: 'ausente', volatile: false });
    else if (other !== count) diffs.push({ table, source: count, restored: other, volatile: volatile(table) });
  }
  for (const [table, count] of restored) {
    if (!source.has(table)) diffs.push({ table, source: 'ausente', restored: count, volatile: false });
  }
  return diffs;
}

function report(diffs, source, restored) {
  const total = (map) => [...map.values()].reduce((sum, value) => sum + value, 0);
  console.log(`[restore] tabelas: origem ${source.size} | restaurada ${restored.size}`);
  console.log(`[restore] linhas:  origem ${total(source)} | restaurada ${total(restored)}`);
  const blocking = diffs.filter((item) => !item.volatile);
  const volatile = diffs.length - blocking.length;
  if (blocking.length === 0) {
    console.log(`[restore] OK: contagens idênticas (tabelas voláteis divergentes: ${volatile})`);
    return true;
  }
  console.error(`[restore] FALHOU: ${blocking.length} tabela(s) divergente(s)`);
  for (const item of blocking.slice(0, 20)) console.error(`  - ${item.table}: ${item.source} -> ${item.restored}`);
  return false;
}

async function main() {
  const url = process.env.SUPABASE_DB_URL;
  if (!url) {
    console.error('[restore] Defina SUPABASE_DB_URL (string de conexão do banco canônico).');
    process.exitCode = 2;
    return;
  }
  const keep = process.argv.includes('--keep-dump');
  const dir = mkdtempSync(join(tmpdir(), 'restore-proof-'));
  const container = `restore-proof-${process.pid}`;
  try {
    const major = serverMajor(url);
    const image = `postgres:${major}-alpine`;
    console.log(`[restore] servidor ${major}; imagem ${image}`);
    const file = dumpDatabase(url, image, dir);
    console.log(`[restore] dump ${(statSync(file).size / 1024 / 1024).toFixed(1)} MB sha256=${await hashFile(file)}`);
    prepareContainer(container, image, dir);
    const errors = restoreDump(container);
    if (errors.length > 0) console.log(`[restore] ${errors.length} erro(s) de restore ignorado(s) (schemas de extensão)`);
    const source = collectCounts(psqlOnSource(image, url, COUNT_QUERY), 'origem');
    const restored = collectCounts(
      docker(['exec', container, 'psql', '-U', 'postgres', '-d', 't', '-tA', '-c', COUNT_QUERY]),
      'restaurada',
    );
    process.exitCode = report(compare(source, restored), source, restored) ? 0 : 1;
  } finally {
    spawnSync('docker', ['rm', '-f', container], { encoding: 'utf8' });
    if (keep) console.log(`[restore] dump preservado em ${dir}`);
    else rmSync(dir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(`[restore] Verificação indisponível: ${error?.message ?? error}`);
  console.error('[restore] Nenhum resultado aprovado.');
  process.exitCode = 2;
});
