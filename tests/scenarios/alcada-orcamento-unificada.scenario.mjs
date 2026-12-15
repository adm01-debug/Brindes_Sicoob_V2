// Executado pelo node:test. Precisa de um PostgreSQL descartável em SICOOB_TEST_DATABASE_URL;
// sem a variável o caso é pulado, para não exigir servidor de banco no runner padrão.
//
// Prova SIC-026: a alçada do PA vale na etapa de orçamento por UM gatilho só.
//   * 20261205180000 criou trg_quote_respects_pa_alcada (versão antiga);
//   * 20261213010000 criou zzzz_quote_respects_pa_alcada (versão vigente);
//   * 20261213160000 remove a antiga e deixa a vigente sozinha;
//   * 20261218210000 corrige a comparacao de status para texto, porque em
//     producao quotes.status e `text` (20260927110050) e `text = quote_status`
//     nao tem operador.
// A fixture usa quotes.status como text, igual à produção, e cria o enum
// `quote_status` porque 20261213010000 o referencia.
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const databaseUrl = process.env.SICOOB_TEST_DATABASE_URL;
const MIGRACOES = [
  "20261205180000_sic026_alcada_do_pa_na_transicao_do_orcamento.sql",
  "20261213010000_sic026_alcada_no_orcamento.sql",
  "20261213160000_sic026_unificar_alcada_do_orcamento.sql",
  "20261218210000_sic026_alcada_compatibilidade_texto.sql",
].map((arquivo) => resolve(import.meta.dirname, "../../supabase/migrations", arquivo));

const SELLER_PA = "11111111-1111-1111-1111-111111111111";
const PA_ID = "22222222-2222-2222-2222-222222222222";

async function comBancoDescartavel(executar) {
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(`
      CREATE SCHEMA IF NOT EXISTS sicoob_alcada_unificada_test;
      SET search_path = sicoob_alcada_unificada_test, public;
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
      EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL;
      END $$;
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
        SELECT NULLIF(current_setting('test.uid', true), '')::uuid
      $$;
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
                       WHERE t.typname = 'quote_status' AND n.nspname = 'public') THEN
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
        pa_id uuid,
        status text NOT NULL DEFAULT 'draft',
        total numeric(12,2) DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      GRANT USAGE ON SCHEMA public, auth TO authenticated;
      GRANT SELECT ON public.profiles, public.pa_budgets TO authenticated;
      GRANT SELECT, INSERT, UPDATE ON public.quotes TO authenticated;
      GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;
    `);
    for (const caminho of MIGRACOES) {
      await client.query(await readFile(caminho, "utf8"));
    }
    await client.query(`RESET ROLE`);
    await client.query(`DELETE FROM public.pa_budgets; DELETE FROM public.profiles; DELETE FROM public.quotes;`);
    await client.query(`INSERT INTO public.profiles VALUES ($1, $2)`, [SELLER_PA, PA_ID]);
    await client.query(`INSERT INTO public.pa_budgets VALUES ($1, 2026, 12, 1000)`, [PA_ID]);
    await client.query(`RESET ROLE`);
    await executar(client);
  } finally {
    await client.query(`
      DROP TRIGGER IF EXISTS zzzz_quote_respects_pa_alcada ON public.quotes;
      DROP TRIGGER IF EXISTS trg_quote_respects_pa_alcada ON public.quotes;
      DROP FUNCTION IF EXISTS public.quote_respects_pa_alcada();
      DROP FUNCTION IF EXISTS public.tg_quote_respects_pa_alcada();
    `).catch(() => {});
    await client.end();
  }
}

async function comoUsuario(client, uid, sql, params = []) {
  await client.query("SET ROLE authenticated");
  if (uid) await client.query("SELECT set_config('test.uid', $1, false)", [uid]);
  try {
    return await client.query(sql, params);
  } finally {
    await client.query("RESET ROLE").catch(() => {});
  }
}

const insercao = `INSERT INTO public.quotes(seller_id, status, total, created_at) VALUES ($1, $2, $3, $4)`;

test("sobra um unico gatilho de alcada e a funcao antiga foi removida", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    const { rows: gatilhos } = await client.query(`
      SELECT tgname FROM pg_trigger
       WHERE tgrelid = 'public.quotes'::regclass AND NOT tgisinternal AND tgname LIKE '%quote_respects_pa_alcada'
       ORDER BY tgname`);
    assert.deepEqual(gatilhos.map((r) => r.tgname), ["zzzz_quote_respects_pa_alcada"]);
    const { rows: funcoes } = await client.query(`
      SELECT proname FROM pg_proc
       WHERE pronamespace = 'public'::regnamespace
         AND proname IN ('quote_respects_pa_alcada', 'tg_quote_respects_pa_alcada')`);
    assert.deepEqual(funcoes.map((r) => r.proname), ["quote_respects_pa_alcada"]);
  });
});

test("a regra da versao vigente continua valendo depois da unificacao", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await assert.rejects(
      comoUsuario(client, SELLER_PA, insercao, [SELLER_PA, "pending", 1500, "2026-12-10"]),
      (error) => error.code === "23514",
    );
    await comoUsuario(client, SELLER_PA, insercao, [SELLER_PA, "draft", 5000, "2026-12-10"]);
    // aumento de valor de orcamento ja enviado: a versao antiga deixava passar
    await client.query(insercao, [SELLER_PA, "pending", 800, "2026-12-10"]);
    await assert.rejects(
      comoUsuario(client, SELLER_PA, `UPDATE public.quotes SET total = 2000 WHERE status = 'pending'`),
      (error) => error.code === "23514",
    );
    // transicao de rascunho para envio
    await assert.rejects(
      comoUsuario(client, SELLER_PA, `UPDATE public.quotes SET status = 'pending' WHERE status = 'draft'`),
      (error) => error.code === "23514",
    );
  });
});

test("com quotes.status text o gatilho aplica a alcada em vez de estourar 42883", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    const { rows: tipo } = await client.query(`
      SELECT data_type FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'quotes' AND column_name = 'status'`);
    assert.equal(tipo[0].data_type, "text");
    const { rows: corpo } = await client.query(`
      SELECT prosrc FROM pg_proc
       WHERE proname = 'quote_respects_pa_alcada' AND pronamespace = 'public'::regnamespace`);
    assert.equal(corpo[0].prosrc.includes("quote_status[]"), false);
    // rascunho acima da alcada grava (nao reserva verba)
    await comoUsuario(client, SELLER_PA, insercao, [SELLER_PA, "draft", 5000, "2026-12-10"]);
    // envio acima da alcada: recusa pela regra, nao por erro de tipo
    await assert.rejects(
      comoUsuario(client, SELLER_PA, insercao, [SELLER_PA, "pending", 1500, "2026-12-10"]),
      (error) => error.code === "23514" && /supera a alçada/.test(error.message),
    );
    // dentro da alcada grava normalmente
    await comoUsuario(client, SELLER_PA, insercao, [SELLER_PA, "pending", 900, "2026-12-10"]);
    const { rows } = await client.query("SELECT count(*)::int AS n FROM public.quotes");
    assert.equal(rows[0].n, 2);
  });
});
