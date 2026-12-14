// Executado pelo node:test. Precisa de um PostgreSQL descartavel em SICOOB_TEST_DATABASE_URL;
// sem a variavel o caso e pulado, para nao exigir servidor de banco no runner padrao.
//
// Prova F-01: quem apenas enxerga o pedido Sicoob nao consegue mais movimentar a
// verba dele. A funcao pa_budget_move_order aceitava qualquer ator que pudesse
// ler o pedido e repassava p_para_estado a pa_budget_apply_state, que aceita
// 'liberado' - abrindo saldo para novos pedidos por fora do fluxo.
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const databaseUrl = process.env.SICOOB_TEST_DATABASE_URL;
const MIGRATION = resolve(
  import.meta.dirname,
  "../../supabase/migrations/20261218170000_f01_verba_move_order_sem_cliente.sql",
);
const ASSINATURA = "public.pa_budget_move_order(uuid, text, text)";

async function comBancoDescartavel(executar) {
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(`
      CREATE SCHEMA IF NOT EXISTS sicoob_verba_cliente_test;
      SET search_path = sicoob_verba_cliente_test, public;
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
      END
      $$;

      -- Assinatura minima: a migration so mexe em privilegio e comentario, entao o
      -- corpo nao importa; o ACL e o alvo do teste.
      CREATE OR REPLACE FUNCTION public.pa_budget_move_order(p_order_id uuid, p_para_estado text, p_motivo text DEFAULT NULL)
      RETURNS void LANGUAGE sql AS $$ SELECT NULL::void $$;

      -- Estado de producao: ACL explicito (sem PUBLIC) e papeis de cliente podendo executar.
      REVOKE EXECUTE ON FUNCTION ${ASSINATURA} FROM PUBLIC;
      GRANT EXECUTE ON FUNCTION ${ASSINATURA} TO authenticated;
      GRANT EXECUTE ON FUNCTION ${ASSINATURA} TO anon;
      GRANT EXECUTE ON FUNCTION ${ASSINATURA} TO service_role;
    `);
    const migration = await readFile(MIGRATION, "utf8");
    await client.query(migration);
    await executar(client);
  } finally {
    await client.end();
  }
}

async function podeExecutar(client, role) {
  const { rows } = await client.query(
    "SELECT has_function_privilege($1, $2, 'EXECUTE') AS pode",
    [role, ASSINATURA],
  );
  return rows[0].pode;
}

test("cliente perde o direito de movimentar a verba e uso interno permanece", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    assert.equal(await podeExecutar(client, "authenticated"), false, "authenticated revogado");
    assert.equal(await podeExecutar(client, "anon"), false, "anon revogado");
    assert.equal(await podeExecutar(client, "service_role"), true, "service_role mantido para uso interno");
    assert.equal(await podeExecutar(client, "postgres"), true, "owner mantem");
  });
});

test("chamada do cliente falha com privilegio insuficiente", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await client.query("SET ROLE authenticated");
    try {
      await assert.rejects(
        () => client.query("SELECT public.pa_budget_move_order(gen_random_uuid(), 'liberado', 'teste')"),
        (erro) => erro.code === "42501",
      );
    } finally {
      await client.query("RESET ROLE").catch(() => {});
    }
  });
});