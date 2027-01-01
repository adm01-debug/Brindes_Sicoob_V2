import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const databaseUrl = process.env.SICOOB_TEST_DATABASE_URL;

const MIGRACAO = resolve(
  import.meta.dirname,
  "../../supabase/migrations/20261227000000_rls_backup_quotes_bitrix_legado.sql",
);
const VOLTA = resolve(
  import.meta.dirname,
  "../../supabase/volta/20261227000000_rls_backup_quotes_bitrix_legado.volta.sql",
);
const PLC43 = resolve(
  import.meta.dirname,
  "../../supabase/migrations/20261221150000_plc43_remove_colunas_bitrix_de_quotes.sql",
);

const TABELA = "public._backup_quotes_bitrix_legado_20261221";

async function comBancoDescartavel(executar) {
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
      EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL;
      END $$;
      DROP TABLE IF EXISTS ${TABELA};
      CREATE TABLE ${TABELA} (id integer, quote_id integer, bitrix_id text);
      INSERT INTO ${TABELA} VALUES (1, 10, 'a'), (2, 20, 'b'), (3, 30, 'c');
      ALTER TABLE ${TABELA} ENABLE ROW LEVEL SECURITY;
      REVOKE ALL ON ${TABELA} FROM PUBLIC, anon, authenticated;
    `);
    await executar(client);
  } finally {
    await client.query(`DROP TABLE IF EXISTS ${TABELA}`).catch(() => {});
    await client.end();
  }
}

async function comoPapel(client, papel, sql) {
  await client.query(`SET ROLE ${papel}`);
  try {
    return await client.query(sql);
  } finally {
    await client.query("RESET ROLE").catch(() => {});
  }
}

test("a migration cria a policy de negacao e mantem a tabela fechada sem apagar linhas", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  const migration = await readFile(MIGRACAO, "utf8");
  await comBancoDescartavel(async (client) => {
    // Estado anterior: RLS ligada, nenhuma policy (negacao implicita).
    const { rows: antes } = await client.query(
      `SELECT relrowsecurity AS rls, (SELECT count(*)::int FROM pg_policies
         WHERE schemaname = 'public' AND tablename = '_backup_quotes_bitrix_legado_20261221') AS policies,
              (SELECT count(*)::int FROM ${TABELA}) AS linhas
         FROM pg_class WHERE oid = '${TABELA}'::regclass`,
    );
    assert.equal(antes[0].rls, true);
    assert.equal(antes[0].policies, 0);
    assert.equal(antes[0].linhas, 3);

    await client.query(migration);

    const { rows: depois } = await client.query(
      `SELECT relrowsecurity AS rls,
              (SELECT count(*)::int FROM ${TABELA}) AS linhas,
              (SELECT count(*)::int FROM pg_policies
                WHERE schemaname = 'public' AND tablename = '_backup_quotes_bitrix_legado_20261221'
                  AND policyname = 'deny_non_service_role'
                  AND permissive = 'RESTRICTIVE'
                  AND roles = ARRAY['public']::name[]
                  AND cmd = 'ALL'
                  AND qual = 'false') AS policies_negacao,
              (SELECT string_agg(policyname, ',' ORDER BY policyname) FROM pg_policies
                WHERE schemaname = 'public' AND tablename = '_backup_quotes_bitrix_legado_20261221') AS nomes
         FROM pg_class WHERE oid = '${TABELA}'::regclass`,
    );
    assert.equal(depois[0].rls, true, "a RLS continua ligada");
    assert.equal(depois[0].policies_negacao, 1, "policy RESTRICTIVE USING (false) criada");
    assert.equal(depois[0].nomes, "deny_non_service_role", "unica policy e a de negacao");
    assert.equal(depois[0].linhas, 3, "nenhuma linha apagada");

    // Visitante nao tem privilegio e nao le nada; dono continua lendo.
    const { rows: privilegios } = await client.query(
      `SELECT
         has_table_privilege('anon', '${TABELA}', 'SELECT') AS anon_select,
         has_table_privilege('authenticated', '${TABELA}', 'SELECT') AS auth_select,
         has_table_privilege('anon', '${TABELA}', 'INSERT') AS anon_insert,
         has_table_privilege('authenticated', '${TABELA}', 'INSERT') AS auth_insert,
         has_table_privilege('service_role', '${TABELA}', 'SELECT') AS service_select`,
    );
    assert.equal(privilegios[0].anon_select, false);
    assert.equal(privilegios[0].auth_select, false);
    assert.equal(privilegios[0].anon_insert, false);
    assert.equal(privilegios[0].auth_insert, false);

    await assert.rejects(
      comoPapel(client, "anon", `SELECT count(*) FROM ${TABELA}`),
      (error) => error.code === "42501",
    );
    await assert.rejects(
      comoPapel(client, "authenticated", `SELECT count(*) FROM ${TABELA}`),
      (error) => error.code === "42501",
    );
    const { rows: dono } = await client.query(`SELECT count(*)::int AS n FROM ${TABELA}`);
    assert.equal(dono[0].n, 3);
  });
});

test("a volta remove a policy sem apagar a tabela e a reaplicacao e idempotente", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  const migration = await readFile(MIGRACAO, "utf8");
  const volta = await readFile(VOLTA, "utf8");
  await comBancoDescartavel(async (client) => {
    await client.query(migration);
    await client.query(migration);
    const { rows: idempotente } = await client.query(
      `SELECT count(*)::int AS n FROM pg_policies
        WHERE schemaname = 'public' AND tablename = '_backup_quotes_bitrix_legado_20261221'`,
    );
    assert.equal(idempotente[0].n, 1, "reaplicar nao duplica a policy");

    // A volta e script de psql (\set ON_ERROR_STOP): no cliente pg a diretiva
    // nao existe, entao so as instrucoes SQL seguem para o banco.
    const voltaSql = volta
      .split("\n")
      .filter((linha) => !linha.trimStart().startsWith("\\"))
      .join("\n");
    await client.query(voltaSql);
    const { rows: depois } = await client.query(
      `SELECT relrowsecurity AS rls,
              (SELECT count(*)::int FROM pg_policies
                WHERE schemaname = 'public' AND tablename = '_backup_quotes_bitrix_legado_20261221') AS policies,
              (SELECT count(*)::int FROM ${TABELA}) AS linhas
         FROM pg_class WHERE oid = '${TABELA}'::regclass`,
    );
    assert.equal(depois[0].rls, true, "a volta mantem a RLS ligada");
    assert.equal(depois[0].policies, 0, "a volta remove a policy");
    assert.equal(depois[0].linhas, 3, "a volta nao apaga linhas");

    await client.query(migration);
    const { rows: reaplicado } = await client.query(
      `SELECT count(*)::int AS n FROM pg_policies
        WHERE schemaname = 'public' AND tablename = '_backup_quotes_bitrix_legado_20261221'
          AND policyname = 'deny_non_service_role'`,
    );
    assert.equal(reaplicado[0].n, 1);
  });
});

test("a PLC-43 que criou a tabela continua sendo a unica origem dela", async () => {
  const sql = await readFile(PLC43, "utf8");
  assert.match(sql, /CREATE TABLE[^;]*_backup_quotes_bitrix_legado_20261221/);
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
});