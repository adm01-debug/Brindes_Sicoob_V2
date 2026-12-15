// Executado pelo node:test. Precisa de um PostgreSQL descartável em SICOOB_TEST_DATABASE_URL;
// sem a variável o caso é pulado, para não exigir servidor de banco no runner padrão.
//
// Prova A-05: o substituto com delegação de aprovação vigente enxerga o pedido
// Sicoob sem precisar de gestão de fulfillment — hoje ele não via a fila nem o
// pedido, e a aprovação travava quando o titular saía.
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const databaseUrl = process.env.SICOOB_TEST_DATABASE_URL;
const MIGRATION = resolve(
  import.meta.dirname,
  "../../supabase/migrations/20261218160000_a05_delegacao_leitura_pedido.sql",
);

const DELEGANTE = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const DELEGADO = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const DELEGADO_OUTRA_COOPERATIVA = "cccccccc-cccc-cccc-cccc-cccccccccccc";
const AUTOR_PEDIDO = "dddddddd-dddd-dddd-dddd-dddddddddddd";
const PEDIDO = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee";
const COOPERATIVA = "11111111-1111-1111-1111-111111111111";
const OUTRA_COOPERATIVA = "22222222-2222-2222-2222-222222222222";
const PA = "33333333-3333-3333-3333-333333333333";

async function comBancoDescartavel(executar) {
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(`
      CREATE SCHEMA IF NOT EXISTS sicoob_delegacao_leitura_test;
      SET search_path = sicoob_delegacao_leitura_test, public;
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
      END $$;
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
        SELECT NULLIF(current_setting('test.uid', true), '')::uuid
      $$;
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace
                       WHERE t.typname='app_role' AND n.nspname='public') THEN
          CREATE TYPE public.app_role AS ENUM ('admin','manager','vendedor','supervisor','dev',
            'gestor_compras','gerente_pa','comprador_pac','comprador_singular');
        END IF;
      END $$;
      CREATE TABLE IF NOT EXISTS public.sicoob_orders (
        id uuid PRIMARY KEY,
        cooperative_id uuid,
        pa_id uuid,
        created_by uuid,
        status text
      );
      CREATE TABLE IF NOT EXISTS public.sicoob_approval_delegations (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        delegator_id uuid,
        delegate_id uuid,
        cooperative_id uuid,
        pa_id uuid,
        competencies text[],
        starts_at timestamptz,
        ends_at timestamptz,
        reason text,
        revoked_at timestamptz
      );
      CREATE TABLE IF NOT EXISTS public.profiles (
        id uuid PRIMARY KEY,
        user_id uuid,
        cooperativa_id uuid,
        pa_id uuid,
        is_active boolean DEFAULT true,
        deleted_at timestamptz
      );
      CREATE TABLE IF NOT EXISTS public.user_roles (user_id uuid, role public.app_role);
      ALTER TABLE public.sicoob_approval_delegations ADD COLUMN IF NOT EXISTS revoked_at timestamptz;
      ALTER TABLE public.sicoob_orders ADD COLUMN IF NOT EXISTS status text;

      -- Dependências de produção simplificadas: o alvo do teste é a composição da
      -- leitura, não a política de alçada (coberta por outros cenários).
      CREATE OR REPLACE FUNCTION public.sicoob_actor_can_manage_fulfillment(p_actor_id uuid, p_order_id uuid)
      RETURNS boolean LANGUAGE sql STABLE AS $$
        SELECT EXISTS (SELECT 1 FROM public.sicoob_orders o WHERE o.id=p_order_id AND o.created_by=p_actor_id)
      $$;
      CREATE OR REPLACE FUNCTION public.sicoob_actor_can_approve(p_actor_id uuid, p_order_id uuid, p_board_only boolean)
      RETURNS boolean LANGUAGE sql STABLE AS $$
        SELECT p_actor_id IS NOT NULL AND EXISTS (
          SELECT 1 FROM public.user_roles r
          WHERE r.user_id=p_actor_id AND r.role::text IN ('gestor_compras','comprador_singular','gerente_pa','admin')
        )
      $$;
      CREATE OR REPLACE FUNCTION public.sicoob_actor_has_active_approval_delegation(p_actor_id uuid, p_order_id uuid)
      RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','public' AS $$
        SELECT EXISTS (
          SELECT 1
          FROM public.sicoob_approval_delegations delegation
          JOIN public.sicoob_orders order_row ON order_row.id=p_order_id
          JOIN public.profiles delegate_profile
            ON delegate_profile.user_id=p_actor_id OR delegate_profile.id=p_actor_id
          WHERE delegation.delegate_id=p_actor_id
            AND delegation.revoked_at IS NULL
            AND delegation.starts_at <= statement_timestamp()
            AND delegation.ends_at > statement_timestamp()
            AND delegation.competencies && ARRAY['approve_order','reject_order']::text[]
            AND delegation.cooperative_id=order_row.cooperative_id
            AND (delegation.pa_id IS NULL OR delegation.pa_id=order_row.pa_id)
            AND delegate_profile.is_active IS TRUE
            AND delegate_profile.deleted_at IS NULL
            AND delegate_profile.cooperativa_id=delegation.cooperative_id
            AND (delegation.pa_id IS NULL OR delegate_profile.pa_id=delegation.pa_id)
            AND public.sicoob_actor_can_approve(
              delegation.delegator_id, p_order_id, order_row.status='escalated_to_board'
            )
        )
      $$;

      GRANT USAGE ON SCHEMA public, auth TO authenticated;
      GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;
      GRANT SELECT ON public.sicoob_orders, public.sicoob_approval_delegations, public.profiles TO authenticated;

      DELETE FROM public.sicoob_approval_delegations;
      DELETE FROM public.user_roles;
      DELETE FROM public.profiles;
      DELETE FROM public.sicoob_orders;
      INSERT INTO public.sicoob_orders (id, cooperative_id, pa_id, created_by, status)
        VALUES ('${PEDIDO}', '${COOPERATIVA}', '${PA}', '${AUTOR_PEDIDO}', 'pending_approval');
      INSERT INTO public.user_roles (user_id, role) VALUES
        ('${DELEGANTE}', 'gerente_pa'::public.app_role);
      INSERT INTO public.profiles (id, user_id, cooperativa_id, pa_id, is_active) VALUES
        ('${DELEGADO}', '${DELEGADO}', '${COOPERATIVA}', '${PA}', true),
        ('${DELEGADO_OUTRA_COOPERATIVA}', '${DELEGADO_OUTRA_COOPERATIVA}', '${OUTRA_COOPERATIVA}', '${PA}', true);
    `);
    const migration = await readFile(MIGRATION, "utf8");
    await client.query(migration);
    await client.query("GRANT EXECUTE ON FUNCTION public.sicoob_current_actor_can_read_order(uuid) TO authenticated");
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

async function podeLer(client, uid) {
  const { rows } = await comoUsuario(
    client,
    uid,
    "SELECT public.sicoob_current_actor_can_read_order($1) AS pode",
    [PEDIDO],
  );
  return rows[0].pode;
}

test("delegacao vigente libera a leitura do pedido para o substituto", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    assert.equal(await podeLer(client, DELEGADO), false, "sem delegação o substituto não lê");
    await client.query(
      `INSERT INTO public.sicoob_approval_delegations
         (delegator_id, delegate_id, cooperative_id, pa_id, competencies, starts_at, ends_at, reason)
       VALUES ($1,$2,$3,$4,ARRAY['approve_order'], now() - interval '1 hour', now() + interval '2 days', 'ferias do titular')`,
      [DELEGANTE, DELEGADO, COOPERATIVA, PA],
    );
    assert.equal(await podeLer(client, DELEGADO), true);
  });
});

test("delegacao revogada, expirada ou de outra cooperativa nao libera", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await client.query(
      `INSERT INTO public.sicoob_approval_delegations
         (delegator_id, delegate_id, cooperative_id, pa_id, competencies, starts_at, ends_at, reason, revoked_at)
       VALUES ($1,$2,$3,$4,ARRAY['approve_order'], now() - interval '1 day', now() + interval '1 day', 'ferias', now())`,
      [DELEGANTE, DELEGADO, COOPERATIVA, PA],
    );
    assert.equal(await podeLer(client, DELEGADO), false, "revogada");

    await client.query("DELETE FROM public.sicoob_approval_delegations");
    await client.query(
      `INSERT INTO public.sicoob_approval_delegations
         (delegator_id, delegate_id, cooperative_id, pa_id, competencies, starts_at, ends_at, reason)
       VALUES ($1,$2,$3,$4,ARRAY['approve_order'], now() - interval '5 days', now() - interval '1 day', 'ferias')`,
      [DELEGANTE, DELEGADO, COOPERATIVA, PA],
    );
    assert.equal(await podeLer(client, DELEGADO), false, "expirada");

    await client.query("DELETE FROM public.sicoob_approval_delegations");
    await client.query(
      `INSERT INTO public.sicoob_approval_delegations
         (delegator_id, delegate_id, cooperative_id, pa_id, competencies, starts_at, ends_at, reason)
       VALUES ($1,$2,$3,$4,ARRAY['approve_order'], now() - interval '1 hour', now() + interval '1 day', 'ferias')`,
      [DELEGANTE, DELEGADO_OUTRA_COOPERATIVA, OUTRA_COOPERATIVA, PA],
    );
    assert.equal(await podeLer(client, DELEGADO_OUTRA_COOPERATIVA), false, "cooperativa diferente");
  });
});

test("caminho original de leitura continua valendo", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    assert.equal(await podeLer(client, AUTOR_PEDIDO), true);
    assert.equal(await podeLer(client, DELEGADO_OUTRA_COOPERATIVA), false);
    await client.query("SELECT set_config('test.uid', '', false)");
    const { rows } = await comoUsuario(
      client,
      null,
      "SELECT public.sicoob_current_actor_can_read_order($1) AS pode",
      [PEDIDO],
    );
    assert.equal(rows[0].pode, false, "anonimo não lê");
  });
});
