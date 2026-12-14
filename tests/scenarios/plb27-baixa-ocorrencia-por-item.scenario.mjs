// Executado pelo node:test. Precisa de um PostgreSQL descartável em SICOOB_TEST_DATABASE_URL;
// sem a variável o caso é pulado, para não exigir servidor de banco no runner padrão.
//
// Prova PLB-27: a ocorrência dá baixa POR ITEM do pedido, sem mexer no total do
// pedido (verba já consumida e total congelado), e a baixa pode ser estornada.
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const databaseUrl = process.env.SICOOB_TEST_DATABASE_URL;
// Base + correção do reenvio (a 20261213130000 é imutável: já está na main).
const MIGRATIONS = [
  "../../supabase/migrations/20261213130000_plb27_baixa_ocorrencia_por_item.sql",
  "../../supabase/migrations/20261218220000_plb27_baixa_ocorrencia_reenvio.sql",
].map((rel) => resolve(import.meta.dirname, rel));

const GESTOR = "11111111-1111-1111-1111-111111111111";
const OUTRO = "99999999-9999-9999-9999-999999999999";
const ORDER = "22222222-2222-2222-2222-222222222222";
const ITEM_A = "33333333-3333-3333-3333-333333333333";
const ITEM_B = "44444444-4444-4444-4444-444444444444";
const INCIDENTE = "55555555-5555-5555-5555-555555555555";
const INCIDENTE_SEM_SOLUCAO = "66666666-6666-6666-6666-666666666666";
const INCIDENTE_OUTRO_ITEM = "77777777-7777-7777-7777-777777777777";

async function comBancoDescartavel(executar) {
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(`
      CREATE SCHEMA IF NOT EXISTS sicoob_plb27_test;
      SET search_path = sicoob_plb27_test, public;
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
      EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL;
      END $$;
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE TABLE IF NOT EXISTS auth.users (id uuid PRIMARY KEY);
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
        SELECT NULLIF(current_setting('test.uid', true), '')::uuid
      $$;
      CREATE TABLE IF NOT EXISTS public.sicoob_orders (
        id uuid PRIMARY KEY,
        total_amount numeric(12,2) NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS public.sicoob_order_items (
        id uuid PRIMARY KEY,
        order_id uuid NOT NULL REFERENCES public.sicoob_orders(id) ON DELETE CASCADE,
        product_name text NOT NULL,
        quantity integer NOT NULL DEFAULT 1,
        line_total_amount numeric(12,2) NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS public.sicoob_order_incidents (
        id uuid PRIMARY KEY,
        order_id uuid NOT NULL REFERENCES public.sicoob_orders(id) ON DELETE CASCADE,
        order_item_id uuid REFERENCES public.sicoob_order_items(id),
        status text NOT NULL DEFAULT 'aberta',
        solucao text,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS public.sicoob_order_incident_events (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        incident_id uuid NOT NULL REFERENCES public.sicoob_order_incidents(id) ON DELETE CASCADE,
        from_status text,
        to_status text,
        solucao text,
        note text,
        actor_id uuid,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE OR REPLACE FUNCTION public.sicoob_actor_can_manage_fulfillment(p_actor_id uuid, p_order_id uuid)
      RETURNS boolean LANGUAGE sql STABLE AS $$
        SELECT p_actor_id IS NOT NULL
           AND p_actor_id <> '99999999-9999-9999-9999-999999999999'::uuid
      $$;
      CREATE OR REPLACE FUNCTION public.sicoob_current_actor_can_read_order(p_order_id uuid)
      RETURNS boolean LANGUAGE sql STABLE AS $$
        SELECT COALESCE(NULLIF(current_setting('test.pode_ler', true), '')::boolean, true)
      $$;
      GRANT USAGE ON SCHEMA public, auth TO authenticated;
      GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;
      GRANT EXECUTE ON FUNCTION public.sicoob_actor_can_manage_fulfillment(uuid, uuid) TO authenticated;
      GRANT EXECUTE ON FUNCTION public.sicoob_current_actor_can_read_order(uuid) TO authenticated;
      GRANT SELECT, INSERT, UPDATE, DELETE ON public.sicoob_orders, public.sicoob_order_items,
        public.sicoob_order_incidents TO authenticated;
      GRANT SELECT, INSERT ON public.sicoob_order_incident_events TO authenticated;
    `);
    for (const migration of MIGRATIONS) {
      await client.query(await readFile(migration, "utf8"));
    }
    await client.query(`
      RESET ROLE;
      DELETE FROM public.sicoob_order_incident_events;
      DELETE FROM public.sicoob_order_item_incident_outcomes;
      DELETE FROM public.sicoob_order_incidents;
      DELETE FROM public.sicoob_order_items;
      DELETE FROM public.sicoob_orders;
      DELETE FROM auth.users;
      INSERT INTO auth.users VALUES ('${GESTOR}'), ('${OUTRO}');
      INSERT INTO public.sicoob_orders VALUES ('${ORDER}', 1000);
      INSERT INTO public.sicoob_order_items VALUES
        ('${ITEM_A}', '${ORDER}', 'Caneca branca', 10, 250),
        ('${ITEM_B}', '${ORDER}', 'Camiseta P', 4, 120);
      INSERT INTO public.sicoob_order_incidents VALUES
        ('${INCIDENTE}', '${ORDER}', NULL, 'resolvida', 'reposicao'),
        ('${INCIDENTE_SEM_SOLUCAO}', '${ORDER}', NULL, 'em_analise', NULL),
        ('${INCIDENTE_OUTRO_ITEM}', '${ORDER}', '${ITEM_B}', 'resolvida', 'credito');
    `);
    await executar(client);
  } finally {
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

const baixa = `SELECT * FROM public.sicoob_register_incident_item_outcome($1, $2, $3, $4)`;

test("baixa por item calcula o valor proporcional e registra o evento", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    const { rows } = await comoUsuario(client, GESTOR, baixa, [INCIDENTE, ITEM_A, 3, "3 canecas trincadas"]);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].solucao, "reposicao");
    assert.equal(rows[0].quantidade, 3);
    assert.equal(Number(rows[0].valor_afetado), 75);
    assert.equal(rows[0].ativo, true);
    assert.equal(rows[0].order_id, ORDER);

    const { rows: eventos } = await client.query(
      `SELECT note FROM public.sicoob_order_incident_events WHERE incident_id = $1`,
      [INCIDENTE],
    );
    assert.equal(eventos.length, 1);
    assert.match(eventos[0].note, /3 canecas trincadas/);

    // o total do pedido não muda: verba consumida e total congelado
    const { rows: pedido } = await client.query(`SELECT total_amount FROM public.sicoob_orders WHERE id = $1`, [ORDER]);
    assert.equal(Number(pedido[0].total_amount), 1000);
  });
});

test("a mesma ocorrencia nao derruba mais unidades do que o item tem", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await assert.rejects(
      comoUsuario(client, GESTOR, baixa, [INCIDENTE, ITEM_A, 11, null]),
      (error) => error.code === "22023" && /entre 1 e 10/.test(error.message),
    );
    await comoUsuario(client, GESTOR, baixa, [INCIDENTE, ITEM_A, 7, null]);
    await assert.rejects(
      comoUsuario(client, GESTOR, baixa, [INCIDENTE_OUTRO_ITEM, ITEM_A, 4, null]),
      (error) => error.code === "22023" && /ja tem 7 de 10/.test(error.message),
    );
    // reenviar dentro do limite atualiza a baixa em vez de duplicar
    const { rows } = await comoUsuario(client, GESTOR, baixa, [INCIDENTE, ITEM_A, 5, null]);
    assert.equal(rows[0].quantidade, 5);
    const { rows: total } = await client.query(
      `SELECT count(*)::int AS n FROM public.sicoob_order_item_incident_outcomes`,
    );
    assert.equal(total[0].n, 1);
  });
});

test("baixa exige solucao registrada, item do pedido e quem cuida do atendimento", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await assert.rejects(
      comoUsuario(client, GESTOR, baixa, [INCIDENTE_SEM_SOLUCAO, ITEM_A, 1, null]),
      (error) => error.code === "22023" && /Registre a solucao/.test(error.message),
    );
    await assert.rejects(
      comoUsuario(client, GESTOR, baixa, [INCIDENTE, "88888888-8888-8888-8888-888888888888", 1, null]),
      (error) => error.code === "P0002",
    );
    await assert.rejects(
      comoUsuario(client, GESTOR, baixa, [INCIDENTE_OUTRO_ITEM, ITEM_A, 1, null]),
      (error) => error.code === "22023" && /outro item do pedido/.test(error.message),
    );
    await assert.rejects(
      comoUsuario(client, OUTRO, baixa, [INCIDENTE, ITEM_A, 1, null]),
      (error) => error.code === "42501",
    );
    // sem sessão
    await assert.rejects(
      comoUsuario(client, null, baixa, [INCIDENTE, ITEM_A, 1, null]),
      (error) => error.code === "28000",
    );
  });
});

test("estorno desativa a baixa, registra o evento e nao soma unidade", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    const { rows: criada } = await comoUsuario(client, GESTOR, baixa, [INCIDENTE, ITEM_A, 8, null]);
    const { rows: estorno } = await comoUsuario(
      client,
      GESTOR,
      `SELECT * FROM public.sicoob_revoke_incident_item_outcome($1)`,
      [criada[0].id],
    );
    assert.equal(estorno[0].ativo, false);
    assert.ok(estorno[0].revoked_at);
    assert.equal(estorno[0].revoked_by, GESTOR);

    // estorno repetido é idempotente
    const { rows: segunda } = await comoUsuario(
      client,
      GESTOR,
      `SELECT * FROM public.sicoob_revoke_incident_item_outcome($1)`,
      [criada[0].id],
    );
    assert.equal(segunda[0].ativo, false);

    // baixa estornada não conta mais no acumulado do item
    await comoUsuario(client, GESTOR, baixa, [INCIDENTE, ITEM_A, 10, null]);
    const { rows: eventos } = await client.query(
      `SELECT count(*)::int AS n FROM public.sicoob_order_incident_events WHERE incident_id = $1`,
      [INCIDENTE],
    );
    assert.equal(eventos[0].n, 3);
  });
});

test("a baixa so aparece para quem pode ler o pedido", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await comoUsuario(client, GESTOR, baixa, [INCIDENTE, ITEM_A, 2, null]);
    const { rows: visivel } = await comoUsuario(
      client,
      GESTOR,
      `SELECT count(*)::int AS n FROM public.sicoob_order_item_incident_outcomes`,
    );
    assert.equal(visivel[0].n, 1);
    await client.query(`SELECT set_config('test.pode_ler', 'false', false)`);
    const { rows: escondida } = await comoUsuario(
      client,
      OUTRO,
      `SELECT count(*)::int AS n FROM public.sicoob_order_item_incident_outcomes`,
    );
    assert.equal(escondida[0].n, 0);
    // escrita direta não existe para o usuário: só pelas RPCs
    await assert.rejects(
      comoUsuario(client, OUTRO, `INSERT INTO public.sicoob_order_item_incident_outcomes
        (incident_id, order_id, order_item_id, solucao, quantidade, valor_afetado)
        VALUES ($1, $2, $3, 'credito', 1, 10)`, [INCIDENTE, ORDER, ITEM_A]),
      (error) => error.code === "42501",
    );
  });
});
