// Executado pelo node:test. Precisa de um PostgreSQL descartável em SICOOB_TEST_DATABASE_URL;
// sem a variável o caso é pulado, para não exigir servidor de banco no runner padrão.
//
// Prova a regra de SIC-054: a aprovação da Singular deixa de valer só no navegador.
// O orçamento de Ponto de Atendimento (PA/PAC) só vai para o cliente depois da
// decisão da Singular — o vendedor do PA não consegue 'pending' nem 'sent', e o
// vendedor sem PA continua livre.
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const databaseUrl = process.env.SICOOB_TEST_DATABASE_URL;
const MIGRATION = resolve(
  import.meta.dirname,
  "../../supabase/migrations/20261218150000_sic054_aprovacao_singular_servidor.sql",
);

const SELLER_PA = "11111111-1111-1111-1111-111111111111";
const SELLER_SEM_PA = "33333333-3333-3333-3333-333333333333";
const PA_ID = "22222222-2222-2222-2222-222222222222";
const SINGULAR_ID = "44444444-4444-4444-4444-444444444444";

async function comBancoDescartavel(executar) {
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(`
      CREATE SCHEMA IF NOT EXISTS sicoob_quote_singular_test;
      SET search_path = sicoob_quote_singular_test, public;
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
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace
                       WHERE t.typname='app_role' AND n.nspname='public') THEN
          CREATE TYPE public.app_role AS ENUM ('admin','manager','vendedor','supervisor','dev',
            'gestor_compras','gerente_pa','comprador_pac','comprador_singular');
        END IF;
      END $$;
      CREATE TABLE IF NOT EXISTS public.profiles (
        id uuid PRIMARY KEY,
        user_id uuid,
        pa_id uuid,
        singular_id uuid,
        cooperativa_id uuid,
        is_active boolean DEFAULT true,
        deleted_at timestamptz
      );
      CREATE TABLE IF NOT EXISTS public.quotes (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        seller_id uuid,
        status public.quote_status NOT NULL DEFAULT 'draft',
        pa_id uuid,
        singular_id uuid,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS user_id uuid;
      ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS singular_id uuid;
      ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS cooperativa_id uuid;
      ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_active boolean DEFAULT true;
      ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
      ALTER TABLE public.quotes ADD COLUMN IF NOT EXISTS pa_id uuid;
      ALTER TABLE public.quotes ADD COLUMN IF NOT EXISTS singular_id uuid;
      ALTER TABLE public.quotes ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
      ALTER TABLE public.quotes ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
      ALTER TABLE public.quotes ADD COLUMN IF NOT EXISTS is_latest_version boolean DEFAULT true;
      CREATE OR REPLACE FUNCTION public.sicoob_actor_is_active(p_actor_id uuid)
      RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT p_actor_id IS NOT NULL $$;
      CREATE OR REPLACE FUNCTION public.can_manage_quote_scope(p_actor_id uuid, p_quote_id uuid)
      RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
      CREATE OR REPLACE FUNCTION public.has_role(p_user_id uuid, p_role public.app_role)
      RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
      GRANT USAGE ON SCHEMA public, auth TO authenticated;
      GRANT SELECT ON public.profiles TO authenticated;
      GRANT SELECT, INSERT, UPDATE ON public.quotes TO authenticated;
      GRANT EXECUTE ON FUNCTION auth.uid(), public.sicoob_actor_is_active(uuid),
        public.can_manage_quote_scope(uuid, uuid), public.has_role(uuid, public.app_role) TO authenticated;
      DELETE FROM public.profiles;
      DELETE FROM public.quotes;
      INSERT INTO public.profiles (id, user_id, pa_id, singular_id, is_active)
        VALUES ('${SELLER_PA}', '${SELLER_PA}', '${PA_ID}', NULL, true);
      INSERT INTO public.profiles (id, user_id, pa_id, singular_id, is_active)
        VALUES ('${SELLER_SEM_PA}', '${SELLER_SEM_PA}', NULL, NULL, true);
    `);
    const migration = await readFile(MIGRATION, "utf8");
    await client.query(migration);
    await executar(client);
  } finally {
    await client.query(`
      DROP TRIGGER IF EXISTS trg_quote_inherit_seller_scope ON public.quotes;
      DROP FUNCTION IF EXISTS public.tg_quote_inherit_seller_scope();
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

async function orcamento(client, sellerId, status) {
  const { rows } = await client.query(
    `INSERT INTO public.quotes(seller_id, status) VALUES ($1, $2) RETURNING id, pa_id, singular_id`,
    [sellerId, status],
  );
  return rows[0];
}

function transicao(client, actorId, quoteId, status) {
  return comoUsuario(
    client,
    actorId,
    `SELECT public.assert_quote_transition($1, q, $3) FROM public.quotes q WHERE q.id = $2`,
    [actorId, quoteId, status],
  );
}

test("orcamento do PA nao vai ao cliente sem aprovacao da Singular", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    const doPa = await orcamento(client, SELLER_PA, "draft");
    assert.equal(doPa.pa_id, PA_ID, "escopo do PA deve ser herdado do perfil do vendedor");

    for (const alvo of ["pending", "sent"]) {
      await assert.rejects(transicao(client, SELLER_PA, doPa.id, alvo), (error) => {
        assert.equal(error.code, "42501");
        assert.match(error.message, /aprovação da Singular/);
        return true;
      });
    }

    await transicao(client, SELLER_PA, doPa.id, "pending_singular_approval");
    await client.query(`UPDATE public.quotes SET status='pending' WHERE id=$1`, [doPa.id]);
    await assert.rejects(transicao(client, SELLER_PA, doPa.id, "sent"), (error) => error.code === "42501");

    await client.query(`UPDATE public.quotes SET status='approved_singular' WHERE id=$1`, [doPa.id]);
    await transicao(client, SELLER_PA, doPa.id, "sent");
  });
});

test("orcamento do PA sem aprovacao legada continua bloqueado", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await client.query(
      `INSERT INTO public.quotes(seller_id, status, pa_id) VALUES ($1, 'pending', $2)`,
      [SELLER_PA, PA_ID],
    );
    const { rows } = await client.query(
      `INSERT INTO public.quotes(seller_id, status, pa_id) VALUES ($1, 'revision', $2) RETURNING id`,
      [SELLER_PA, PA_ID],
    );
    await assert.rejects(
      transicao(client, SELLER_PA, rows[0].id, "pending"),
      (error) => error.code === "42501",
    );
  });
});

test("vendedor sem PA continua enviando direto e aprovando com PDF", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    const semPa = await orcamento(client, SELLER_SEM_PA, "draft");
    assert.equal(semPa.pa_id, null);
    assert.equal(semPa.singular_id, null);

    await transicao(client, SELLER_SEM_PA, semPa.id, "pending");
    await client.query(`UPDATE public.quotes SET status='pending' WHERE id=$1`, [semPa.id]);
    await transicao(client, SELLER_SEM_PA, semPa.id, "sent");

    const outro = await orcamento(client, SELLER_SEM_PA, "draft");
    await transicao(client, SELLER_SEM_PA, outro.id, "sent");
  });
});