// Executado pelo node:test. Precisa de PostgreSQL descartavel em SICOOB_TEST_DATABASE_URL.
// Prova A-07: quem esqueceu a senha (anon, sem sessao) volta a conseguir registrar
// o pedido em password_reset_requests, mas so no estado pendente.
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const databaseUrl = process.env.SICOOB_TEST_DATABASE_URL;
const MIGRATION = resolve(
  import.meta.dirname,
  "../../supabase/migrations/20261218190000_a07_reset_senha_insert_anon.sql",
);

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
      END $$;
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE TABLE IF NOT EXISTS public.password_reset_requests (
        id uuid primary key default gen_random_uuid(),
        email text not null,
        user_id uuid,
        status text not null default 'pending' check (status in ('pending','approved','rejected')),
        requested_at timestamptz not null default now(),
        reviewed_at timestamptz,
        reviewed_by uuid,
        reviewer_notes text
      );
      ALTER TABLE public.password_reset_requests ENABLE ROW LEVEL SECURITY;
      GRANT INSERT ON public.password_reset_requests TO anon, authenticated;
      -- Estado de producao antes da correcao: INSERT so para os papeis logados.
      DROP POLICY IF EXISTS "anon_cria_solicitacao_reset_pendente" ON public.password_reset_requests;
      DELETE FROM public.password_reset_requests;
      DROP POLICY IF EXISTS "sicoob_merged_970ee2fa70918a82_insert" ON public.password_reset_requests;
      CREATE POLICY "sicoob_merged_970ee2fa70918a82_insert" ON public.password_reset_requests
        FOR INSERT TO authenticated, service_role
        WITH CHECK (status = 'pending' AND reviewed_at IS NULL AND reviewed_by IS NULL AND user_id IS NULL);
    `);
    await executar(client);
  } finally {
    await client.end();
  }
}

test("anon registra o pedido de recuperacao depois da migration", { skip: !databaseUrl }, async () => {
  await comBancoDescartavel(async (client) => {
    const sql = await readFile(MIGRATION, "utf8");

    // Antes: anon nao tem policy de INSERT -> 42501.
    await client.query("SET ROLE anon");
    await assert.rejects(
      client.query("INSERT INTO public.password_reset_requests(email) VALUES ('antes@x.test')"),
      /row-level security|permission denied/i,
    );
    await client.query("RESET ROLE");

    await client.query(sql);

    await client.query("SET ROLE anon");
    await client.query("INSERT INTO public.password_reset_requests(email) VALUES ('esqueci@x.test')");
    // anon nao pode ler a tabela: a conferencia roda como o dono da conexao.
    await client.query("RESET ROLE");
    const { rows } = await client.query(
      "SELECT email, status, reviewed_at, reviewed_by, user_id FROM public.password_reset_requests WHERE email='esqueci@x.test'",
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].status, "pending");
    assert.equal(rows[0].reviewed_at, null);
    assert.equal(rows[0].reviewed_by, null);
    assert.equal(rows[0].user_id, null);
  });
});

test("anon nao consegue se auto-aprovar no INSERT", { skip: !databaseUrl }, async () => {
  await comBancoDescartavel(async (client) => {
    await client.query(await readFile(MIGRATION, "utf8"));
    await client.query("SET ROLE anon");

    await assert.rejects(
      client.query(
        "INSERT INTO public.password_reset_requests(email, status) VALUES ('malicioso@x.test', 'approved')",
      ),
      /row-level security|permission denied|violates check constraint/i,
    );
    await assert.rejects(
      client.query(
        `INSERT INTO public.password_reset_requests(email, reviewed_at) VALUES ('revisado@x.test', now())`,
      ),
      /row-level security|permission denied/i,
    );
    await client.query("RESET ROLE");
  });
});