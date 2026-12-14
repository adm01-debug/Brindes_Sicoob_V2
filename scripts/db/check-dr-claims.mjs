#!/usr/bin/env node
// QA-66: transforma as alegacoes de recuperacao de desastre em medida.
//
// docs/DR.md afirmava PITR, versionamento de buckets e replicacao regional sem
// prova. Este script le o banco de origem (somente leitura) e diz, para cada
// afirmacao, se a evidencia a confirma, a contradiz ou nao alcanca.
//
// Uso:
//   SUPABASE_DB_URL='postgresql://...' node scripts/db/check-dr-claims.mjs [--json]
//
// Saida 1 quando qualquer afirmacao for CONTRADITA: doc e realidade divergiram.
import { Client } from 'pg';
import { evaluateClaims, hasContradiction } from './dr-claims.lib.mjs';

const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error('::error title=SUPABASE_DB_URL ausente::exporte a URL do banco para medir o DR');
  process.exit(2);
}

const asJson = process.argv.includes('--json');

async function readEvidence(client) {
  const settings = await client.query(
    `select name, setting from pg_settings
      where name in ('archive_mode', 'archive_command', 'wal_level')`,
  );
  const byName = Object.fromEntries(settings.rows.map((r) => [r.name, r.setting]));
  const archiver = await client.query(
    'select archived_count::int as archived, failed_count::int as failed from pg_stat_archiver',
  );
  const buckets = await client.query(
    `select name, versioning_status from storage.buckets order by name`,
  );
  const repl = await client.query(
    `select (select count(*) from pg_stat_replication)::int as replication,
            (select count(*) from pg_subscription)::int as subscriptions`,
  );
  return {
    archive: {
      archiveMode: byName.archive_mode,
      archiveCommand: byName.archive_command,
      archivedCount: archiver.rows[0]?.archived ?? 0,
      failedCount: archiver.rows[0]?.failed ?? 0,
    },
    buckets: buckets.rows.map((r) => ({ name: r.name, versioningStatus: r.versioning_status })),
    replication: {
      replicas: repl.rows[0]?.replication ?? 0,
      subscriptions: repl.rows[0]?.subscriptions ?? 0,
    },
  };
}

const client = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
try {
  await client.connect();
  const evidence = await readEvidence(client);
  const verdicts = evaluateClaims(evidence);

  if (asJson) {
    console.log(JSON.stringify({ evidence, verdicts }, null, 2));
  } else {
    for (const v of verdicts) {
      console.log(`${v.status.padEnd(13)} ${v.id.padEnd(11)} ${v.detail}`);
      console.log(`              fonte: ${v.docLine}`);
    }
  }
  process.exit(hasContradiction(verdicts) ? 1 : 0);
} catch (error) {
  console.error(`::error title=medicao do DR falhou::${error.message}`);
  process.exit(2);
} finally {
  await client.end().catch(() => {});
}