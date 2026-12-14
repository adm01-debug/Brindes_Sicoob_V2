// Executado pelo node:test. Precisa de um PostgreSQL descartável em SICOOB_TEST_DATABASE_URL;
// sem a variável o caso é pulado, para não exigir servidor de banco no runner padrão.
//
// Prova a 20261213020000: `ensure_admin_audit_log_partitions()` deixa de recriar
// as policies das partições mensais de `admin_audit_log` com `auth.uid()` por
// linha, e as partições que já nasceram no padrão antigo são reparadas.
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const databaseUrl = process.env.SICOOB_TEST_DATABASE_URL;
const MIGRATION = resolve(
  import.meta.dirname,
  "../../supabase/migrations/20261213020000_audit_log_partitions_rls_initplan.sql",
);

const PARTICIONADAS = [
  "admin_audit_log_y2026_m11",
  "admin_audit_log_y2026_m12",
  "admin_audit_log_y2027_m01",
];

async function comBancoDescartavel(executar) {
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(`
      CREATE SCHEMA IF NOT EXISTS sicoob_initplan_test;
      SET search_path = sicoob_initplan_test, public;
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
                       WHERE t.typname = 'app_role' AND n.nspname = 'public') THEN
          CREATE TYPE public.app_role AS ENUM ('admin', 'manager', 'seller', 'viewer');
        END IF;
      EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL;
      END $$;
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
        SELECT NULLIF(current_setting('test.uid', true), '')::uuid
      $$;
      CREATE OR REPLACE FUNCTION public.has_role(p_user uuid, p_role public.app_role)
      RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT true $$;
      DROP TABLE IF EXISTS public.admin_audit_log CASCADE;
      CREATE TABLE public.admin_audit_log (
        id bigserial,
        created_at timestamptz NOT NULL DEFAULT now(),
        actor_id uuid,
        action text,
        payload jsonb
      ) PARTITION BY RANGE (created_at);
      CREATE TABLE public.admin_audit_log_y2026_m11 PARTITION OF public.admin_audit_log
        FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');
      CREATE TABLE public.admin_audit_log_y2026_m12 PARTITION OF public.admin_audit_log
        FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');
      CREATE TABLE public.admin_audit_log_y2026_m10 PARTITION OF public.admin_audit_log
        FOR VALUES FROM ('2026-10-01') TO ('2026-11-01');
    `);
    // partições no padrão antigo, como produção tinha
    for (const tabela of ["admin_audit_log_y2026_m11", "admin_audit_log_y2026_m12", "admin_audit_log_y2026_m10"]) {
      await client.query(`
        ALTER TABLE public.${tabela} ENABLE ROW LEVEL SECURITY;
        DROP POLICY IF EXISTS "Admins can insert audit logs" ON public.${tabela};
        CREATE POLICY "Admins can insert audit logs" ON public.${tabela}
          FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
        DROP POLICY IF EXISTS "Admins can view audit logs" ON public.${tabela};
        CREATE POLICY "Admins can view audit logs" ON public.${tabela}
          FOR SELECT USING (public.has_role(auth.uid(), 'admin'::public.app_role));
      `);
    }
    await client.query(await readFile(MIGRATION, "utf8"));
    await executar(client);
  } finally {
    await client.query("DROP TABLE IF EXISTS public.admin_audit_log CASCADE;").catch(() => {});
    await client.end();
  }
}

function initplanOk(expr) {
  const total = (expr.match(/auth\.uid\(\)/gi) || []).length;
  const envolvido = (expr.match(/\(\s*SELECT\s+auth\.uid\(\)(\s+AS\s+\w+)?\s*\)/gi) || []).length;
  return total > 0 && total === envolvido;
}

async function policiesComInitplan(client) {
  const { rows } = await client.query(`
    SELECT tablename, policyname, COALESCE(qual, '') || ' ' || COALESCE(with_check, '') AS expr
      FROM pg_policies
     WHERE schemaname = 'public' AND tablename LIKE 'admin\\_audit\\_log\\_y%'
     ORDER BY tablename, policyname`);
  return rows;
}

test("particoes existentes saem do padrao antigo e ficam com (SELECT auth.uid())", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    const rows = await policiesComInitplan(client);
    assert.equal(rows.length, 6, "duas policies por particao reparada");
    for (const row of rows) {
      assert.ok(initplanOk(row.expr), `${row.tablename}.${row.policyname}: ${row.expr.trim()}`);
    }
    const { rows: semChave } = await client.query(`
      SELECT count(*)::int AS n FROM pg_policies
       WHERE schemaname = 'public' AND tablename LIKE 'admin\\_audit\\_log\\_y%'
         AND policyname NOT IN ('Admins can insert audit logs', 'Admins can view audit logs')`);
    assert.equal(semChave[0].n, 0, "a migration nao cria policy extra");
  });
});

test("ensure_admin_audit_log_partitions cria particao nova ja no padrao initplan", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await client.query(`SELECT public.ensure_admin_audit_log_partitions(2)`);
    const nomes = new Set(PARTICIONADAS);
    const rows = (await policiesComInitplan(client)).filter((row) => nomes.has(row.tablename));
    assert.ok(rows.length >= 4, "particoes do mes corrente e do seguinte existem");
    for (const row of rows) {
      assert.ok(initplanOk(row.expr), `${row.tablename}.${row.policyname}: ${row.expr.trim()}`);
    }
    // segunda execucao e idempotente: nada muda
    const antes = (await policiesComInitplan(client)).map((row) => `${row.tablename}.${row.policyname}:${row.expr}`);
    await client.query(`SELECT public.ensure_admin_audit_log_partitions(2)`);
    const depois = (await policiesComInitplan(client)).map((row) => `${row.tablename}.${row.policyname}:${row.expr}`);
    assert.deepEqual(depois, antes);
  });
});

test("a funcao nao fica executavel por anon nem por authenticated", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    const { rows } = await client.query(`
      SELECT has_function_privilege('anon', 'public.ensure_admin_audit_log_partitions(integer)', 'EXECUTE') AS anon,
             has_function_privilege('authenticated', 'public.ensure_admin_audit_log_partitions(integer)', 'EXECUTE') AS autenticado`);
    assert.equal(rows[0].anon, false);
    assert.equal(rows[0].autenticado, false);
  });
});
