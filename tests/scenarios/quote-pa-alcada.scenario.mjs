// Executado pelo node:test. Precisa de um PostgreSQL descartável em SICOOB_TEST_DATABASE_URL;
// sem a variável o caso é pulado, para não exigir servidor de banco no runner padrão.
//
// Prova a regra de SIC-026: a alçada do PA vale na etapa de orçamento, não só no
// pedido — o gatilho `zzzz_quote_respects_pa_alcada` bloqueia a entrada no fluxo
// comercial acima de `pa_budgets.limite_alcada` do PA do vendedor.
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const databaseUrl = process.env.SICOOB_TEST_DATABASE_URL;
// 20261218210000 roda depois e troca a comparação de status para texto: é a
// versão que fica em produção (quotes.status é `text`, ver 20260927110050).
const MIGRACOES = [
  "20261213010000_sic026_alcada_no_orcamento.sql",
  "20261218210000_sic026_alcada_compatibilidade_texto.sql",
].map((arquivo) => resolve(import.meta.dirname, "../../supabase/migrations", arquivo));

const SELLER_PA = "11111111-1111-1111-1111-111111111111";
const PA_ID = "22222222-2222-2222-2222-222222222222";
const SELLER_SEM_PA = "33333333-3333-3333-3333-333333333333";

async function comBancoDescartavel(executar) {
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(`
      CREATE SCHEMA IF NOT EXISTS sicoob_quote_alcada_test;
      SET search_path = sicoob_quote_alcada_test, public;
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
      END $$;
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
        SELECT NULLIF(current_setting('test.uid', true), '')::uuid
      $$;
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace
                       WHERE t.typname='quote_status' AND n.nspname='public') THEN
          CREATE TYPE public.quote_status AS ENUM ('draft','pending','sent','approved','rejected','expired',
            'pending_approval','pending_singular_approval','approved_singular','rejected_singular',
            'revision','viewed','converted');
        END IF;
      END $$;
      CREATE TABLE IF NOT EXISTS public.profiles (id uuid PRIMARY KEY, pa_id uuid);
      CREATE TABLE IF NOT EXISTS public.pa_budgets (pa_id uuid, ano integer, mes integer, limite_alcada numeric);
      CREATE TABLE IF NOT EXISTS public.quotes (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        seller_id uuid,
        status public.quote_status NOT NULL DEFAULT 'draft',
        total numeric(12,2) DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      GRANT USAGE ON SCHEMA public, auth TO authenticated;
      GRANT SELECT ON public.profiles, public.pa_budgets TO authenticated;
      GRANT SELECT, INSERT, UPDATE ON public.quotes TO authenticated;
      GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;
      DELETE FROM public.pa_budgets;
      DELETE FROM public.profiles;
      DELETE FROM public.quotes;
      INSERT INTO public.profiles VALUES ('${SELLER_PA}', '${PA_ID}');
      INSERT INTO public.pa_budgets VALUES ('${PA_ID}', 2026, 12, 1000);
      INSERT INTO public.profiles VALUES ('${SELLER_SEM_PA}', NULL);
    `);
    for (const caminho of MIGRACOES) {
      await client.query(await readFile(caminho, "utf8"));
    }
    await executar(client);
  } finally {
    await client.query(`
      DROP TRIGGER IF EXISTS zzzz_quote_respects_pa_alcada ON public.quotes;
      DROP FUNCTION IF EXISTS public.quote_respects_pa_alcada();
    `).catch(() => {});
    await client.end();
  }
}

async function comoUsuario(client, uid, sql, params = []) {
  await client.query("SET ROLE authenticated");
  await client.query("SELECT set_config('test.uid', $1, false)", [uid]);
  try {
    return await client.query(sql, params);
  } finally {
    await client.query("RESET ROLE").catch(() => {});
  }
}

const insercao = `INSERT INTO public.quotes(seller_id, status, total, created_at) VALUES ($1, $2, $3, $4)`;

test("alcada do PA bloqueia o orcamento acima do limite na entrada do fluxo comercial", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await assert.rejects(
      comoUsuario(client, SELLER_PA, insercao, [SELLER_PA, "pending", 1500, "2026-12-10"]),
      (error) => {
        assert.equal(error.code, "23514");
        assert.match(error.message, /supera a alçada/);
        return true;
      },
    );
    await assert.rejects(
      comoUsuario(client, SELLER_PA, insercao, [SELLER_PA, "pending_approval", 5000, "2026-12-10"]),
      (error) => error.code === "23514",
    );
    await comoUsuario(client, SELLER_PA, insercao, [SELLER_PA, "pending", 800, "2026-12-10"]);
    await comoUsuario(client, SELLER_PA, insercao, [SELLER_PA, "draft", 5000, "2026-12-10"]);
  });
});

test("sem verba na competencia e vendedor sem PA continuam livres", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await comoUsuario(client, SELLER_PA, insercao, [SELLER_PA, "pending", 5000, "2026-11-10"]);
    await comoUsuario(client, SELLER_SEM_PA, insercao, [SELLER_SEM_PA, "pending", 5000, "2026-12-10"]);
    await comoUsuario(client, null, insercao, [null, "pending", 5000, "2026-12-10"]).catch(() => {});
  });
});

test("transicao de rascunho para envio nao burla a alcada e legado segue aprovavel", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await client.query(insercao, [SELLER_PA, "draft", 5000, "2026-12-10"]);
    await assert.rejects(
      comoUsuario(client, SELLER_PA, `UPDATE public.quotes SET status='pending' WHERE status='draft'`),
      (error) => error.code === "23514",
    );
    await client.query(insercao, [SELLER_PA, "sent", 5000, "2026-12-10"]);
    await comoUsuario(
      client,
      SELLER_PA,
      `UPDATE public.quotes SET status='rejected_singular' WHERE status='sent'`,
    );
    await client.query(insercao, [SELLER_PA, "pending", 800, "2026-12-10"]);
    await assert.rejects(
      comoUsuario(client, SELLER_PA, `UPDATE public.quotes SET total=2000 WHERE status='pending' AND total=800`),
      (error) => error.code === "23514",
    );
  });
});

test("manutencao e servico nao sao bloqueados", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await client.query(insercao, [SELLER_PA, "pending", 99999, "2026-12-10"]);
    const { rows } = await client.query("SELECT count(*)::int AS n FROM public.quotes");
    assert.equal(rows[0].n, 1);
  });
});