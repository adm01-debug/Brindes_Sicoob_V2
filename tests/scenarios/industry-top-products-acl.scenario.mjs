// Executado pelo node:test. Precisa de um PostgreSQL descartável em SICOOB_TEST_DATABASE_URL;
// sem a variável os casos são pulados, para não exigir servidor de banco no runner padrão.
//
// Cobre a migration 20261201210000_revogar_public_do_get_industry_top_products.sql.
// O cenário reproduz a causa real: 20261130120000 fez DROP FUNCTION + CREATE FUNCTION
// para acrescentar as colunas da janela anterior, e CREATE FUNCTION nasce com a ACL
// default (EXECUTE para PUBLIC). Como a migration só concedeu `authenticated`, PUBLIC
// e anon voltaram a executar um SECURITY DEFINER de BI.
//
// Os arquivos de cenário rodam em paralelo e compartilham o servidor, então cada
// execução usa um banco próprio quando pode criar banco; sem essa permissão cai para
// o banco da URL e limpa a função no fim.
import assert from "node:assert/strict";
import test from "node:test";
import { loadAuthorizedTargets } from "../../scripts/db/apply-sicoob-migrations.mjs";

const databaseUrl = process.env.SICOOB_TEST_DATABASE_URL;
const VERSION = "20261201210000";
const MIGRATION = loadAuthorizedTargets().find((target) => target.version === VERSION);
assert.ok(MIGRATION, `migration ${VERSION} ausente da allowlist de aplicação`);

const ASSINATURA = "public.get_industry_top_products(text[], integer, integer)";

// Reproduz o estado deixado por 20261130120000 (DROP + CREATE + GRANT authenticated).
const ACL_REGREDIDA = `
  DROP FUNCTION IF EXISTS public.get_industry_top_products(text[], integer, integer);
  CREATE FUNCTION public.get_industry_top_products(
    _company_ids text[],
    _days integer DEFAULT 90,
    _limit integer DEFAULT 1000
  )
  RETURNS TABLE (product_id text, total_quantity bigint)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
  AS $cenario$ SELECT NULL::text, NULL::bigint WHERE false $cenario$;
  GRANT EXECUTE ON FUNCTION public.get_industry_top_products(text[], integer, integer) TO authenticated;
`;

const DOWN = `
  GRANT EXECUTE ON FUNCTION public.get_industry_top_products(text[], integer, integer)
    TO PUBLIC, anon, authenticated, service_role;
`;

async function comBancoDescartavel(executar) {
  const { default: pg } = await import("pg");
  const admin = new pg.Client({ connectionString: databaseUrl });
  await admin.connect();
  const nome = `sicoob_bi_acl_${process.pid}_${Date.now()}`;
  const isolada = new URL(databaseUrl);
  isolada.pathname = `/${nome}`;
  let client = null;
  let bancoProprio = false;
  try {
    try {
      await admin.query(`CREATE DATABASE ${nome}`);
      bancoProprio = true;
      client = new pg.Client({ connectionString: isolada.toString() });
      await client.connect();
    } catch (erro) {
      if (erro.code !== "42501") throw erro;
      client = new pg.Client({ connectionString: databaseUrl });
      await client.connect();
    }
    await client.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
      END $$;
      CREATE SCHEMA IF NOT EXISTS sicoob_bi_acl_test;
      CREATE TABLE IF NOT EXISTS sicoob_bi_acl_test.probe_schema_migrations(version text PRIMARY KEY);
      TRUNCATE sicoob_bi_acl_test.probe_schema_migrations;
    `);
    await client.query(ACL_REGREDIDA);
    await executar(client);
  } finally {
    if (client) {
      if (!bancoProprio) {
        await client
          .query(`DROP FUNCTION IF EXISTS public.get_industry_top_products(text[], integer, integer)`)
          .catch(() => {});
      }
      await client.end().catch(() => {});
    }
    if (bancoProprio) {
      await admin.query(`DROP DATABASE IF EXISTS ${nome} WITH (FORCE)`).catch(() => {});
    }
    await admin.end().catch(() => {});
  }
}

// anon/authenticated/service_role via has_function_privilege; PUBLIC via aclexplode
// (PUBLIC não é papel, não pode ir em has_function_privilege).
async function aclEfetiva(client) {
  const { rows } = await client.query(`
    SELECT has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
           has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated,
           has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role,
           EXISTS (
             SELECT 1
             FROM aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
             WHERE a.grantee = 0 AND a.privilege_type = 'EXECUTE'
           ) AS public
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'get_industry_top_products'
  `);
  assert.equal(rows.length, 1, "o cenário precisa de exatamente uma assinatura da função");
  return rows[0];
}

test("DROP+CREATE reabre PUBLIC e a migration fecha sem perder authenticated", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    const antes = await aclEfetiva(client);
    assert.equal(antes.public, true, "o cenário deve reproduzir o PUBLIC EXECUTE da ACL default");
    assert.equal(antes.anon, true, "anon herda EXECUTE de PUBLIC antes da correção");

    await client.query(MIGRATION.sql);

    const depois = await aclEfetiva(client);
    assert.equal(depois.public, false, `PUBLIC ainda executa ${ASSINATURA}`);
    assert.equal(depois.anon, false, `anon ainda executa ${ASSINATURA}`);
    assert.equal(depois.authenticated, true, "o hook de Inteligência Comercial precisa de authenticated");
    assert.equal(depois.service_role, true, "service_role precisa manter EXECUTE");
  });
});

test("reaplicação é idempotente e o Down documentado devolve a ACL anterior", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await client.query(MIGRATION.sql);
    await client.query(MIGRATION.sql);

    const reaplicada = await aclEfetiva(client);
    assert.equal(reaplicada.public, false, "a reaplicação não pode reabrir PUBLIC");
    assert.equal(reaplicada.authenticated, true, "a reaplicação não pode derrubar authenticated");

    await client.query(DOWN);
    const revertido = await aclEfetiva(client);
    assert.equal(revertido.public, true, "o Down não devolveu PUBLIC");
    assert.equal(revertido.anon, true, "o Down não devolveu anon");
  });
});

function extrairAssercao(sql) {
  const inicio = sql.indexOf("DO $assert$");
  assert.notEqual(inicio, -1, "asserção de ACL ausente na migration");
  const marcador = "$assert$;";
  const fim = sql.indexOf(marcador, inicio) + marcador.length;
  return sql.slice(inicio, fim);
}

test("ausência da função aborta antes de revogar nada", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await client.query("DROP FUNCTION public.get_industry_top_products(text[], integer, integer)");
    await assert.rejects(
      client.query(MIGRATION.sql),
      /get_industry_top_products\(text\[\], integer, integer\) nao existe/,
    );
  });
});

test("vazamento reintroduzido aborta o lote e não registra a migration", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await client.query(MIGRATION.sql);
    // Lote atômico, como o apply real: migration aplicada e registrada na mesma transação.
    await client.query("BEGIN");
    await client.query(
      "INSERT INTO sicoob_bi_acl_test.probe_schema_migrations(version) VALUES ($1)",
      [VERSION],
    );
    await client.query(
      "GRANT EXECUTE ON FUNCTION public.get_industry_top_products(text[], integer, integer) TO anon",
    );
    await assert.rejects(
      client.query(extrairAssercao(MIGRATION.sql)),
      /get_industry_top_products ainda executavel por anon/,
    );
    await client.query("ROLLBACK");

    const { rows } = await client.query(
      "SELECT count(*)::int AS total FROM sicoob_bi_acl_test.probe_schema_migrations",
    );
    assert.equal(rows[0].total, 0, "o registro da migration não pode sobreviver ao aborto");

    const apos = await aclEfetiva(client);
    assert.equal(apos.anon, false, "o aborto precisa desfazer o grant vazado");
  });
});
