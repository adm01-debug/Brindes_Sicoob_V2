// Executado pelo node:test. Precisa de um PostgreSQL descartável em SICOOB_TEST_DATABASE_URL;
// sem a variável o caso é pulado, para não exigir servidor de banco no runner padrão.
//
// Prova a regra de PLB-10: os tributos marcados na tela de condições comerciais
// (`taxes_included` / `taxes_pending`) chegam de fato a `public.quotes`. Antes da
// migration 20261218200000 o formulário enviava os campos, `save_quote_atomic`
// ignorava e a proposta saía como "não informado".
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const databaseUrl = process.env.SICOOB_TEST_DATABASE_URL;
const semBanco = databaseUrl ? false : "SICOOB_TEST_DATABASE_URL ausente";
const MIGRATION = resolve(
  import.meta.dirname,
  "../../supabase/migrations/20261218200000_plb10_tributos_no_salvamento_atomico.sql",
);

const SELLER = "11111111-1111-1111-1111-111111111111";

async function comBancoDescartavel(executar) {
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(`
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
        SELECT NULLIF(current_setting('test.uid', true), '')::uuid
      $$;
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace
                       WHERE t.typname='quote_status' AND n.nspname='public') THEN
          CREATE TYPE public.quote_status AS ENUM ('draft','pending','sent','approved','rejected','expired',
            'pending_approval','pending_singular_approval','approved_singular','rejected_singular',
            'revision','viewed','converted');
        END IF;
      EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL;
      END $$;
      DROP TABLE IF EXISTS public.quote_item_personalizations, public.quote_items, public.quotes CASCADE;
      CREATE TABLE public.quotes (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        client_id text, client_name text, client_email text, client_phone text, client_company text,
        seller_id uuid, organization_id uuid,
        -- Produção usa text com CHECK (ver 20260927110050): o tipo legado não tem
        -- o operador enum = text que a função usa ao comparar o status.
        status text NOT NULL DEFAULT 'draft',
        subtotal numeric(12,2) NOT NULL DEFAULT 0,
        discount_percent numeric(5,2) NOT NULL DEFAULT 0,
        discount_amount numeric(12,2) NOT NULL DEFAULT 0,
        total numeric(12,2) NOT NULL DEFAULT 0,
        total_cost numeric(12,2) NOT NULL DEFAULT 0,
        negotiation_markup_percent numeric(5,2) NOT NULL DEFAULT 0,
        payment_terms text, delivery_time text, shipping_type text,
        shipping_cost numeric(12,2), notes text, internal_notes text,
        valid_until timestamptz,
        taxes_included text[] NOT NULL DEFAULT '{}'::text[],
        taxes_pending text[] NOT NULL DEFAULT '{}'::text[],
        row_version integer NOT NULL DEFAULT 1,
        is_latest_version boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT quotes_taxes_included_sem_vazio CHECK (array_position(taxes_included, '') IS NULL),
        CONSTRAINT quotes_taxes_pending_sem_vazio CHECK (array_position(taxes_pending, '') IS NULL)
      );
      CREATE TABLE public.quote_items (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        quote_id uuid NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
        product_id text, product_name text NOT NULL, product_sku text, product_image_url text,
        quantity integer NOT NULL DEFAULT 0, unit_price numeric(12,2) NOT NULL DEFAULT 0,
        unit_cost numeric(12,2) NOT NULL DEFAULT 0, subtotal numeric(12,2) NOT NULL DEFAULT 0,
        color_name text, color_hex text, notes text, sort_order integer,
        kit_group_id text, kit_name text, size_code text, gender text,
        source_variant_id text, source_variant_sku text, price_confirmed_at timestamptz,
        catalog_checked_at timestamptz, catalog_available_stock integer,
        catalog_minimum_quantity integer, catalog_valid_until timestamptz,
        catalog_stock_is_reserved boolean NOT NULL DEFAULT false,
        historical_unit_price numeric(12,2), price_changed boolean NOT NULL DEFAULT false
      );
      CREATE TABLE public.quote_item_personalizations (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        quote_item_id uuid NOT NULL REFERENCES public.quote_items(id) ON DELETE CASCADE,
        technique_id text, technique_name text, colors_count integer, positions_count integer,
        area_cm2 numeric, width_cm numeric, height_cm numeric, personalized_quantity integer,
        setup_cost numeric(12,2) NOT NULL DEFAULT 0, unit_cost numeric(12,2) NOT NULL DEFAULT 0,
        total_cost numeric(12,2) NOT NULL DEFAULT 0, notes text
      );
      CREATE OR REPLACE FUNCTION public.can_view_all_sales() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
      CREATE OR REPLACE FUNCTION public.get_user_org_ids(p_user_id uuid)
        RETURNS TABLE(organization_id uuid) LANGUAGE sql STABLE AS $$ SELECT NULL::uuid WHERE false $$;
      CREATE OR REPLACE FUNCTION public.append_quote_history_note(
        p_quote_id uuid, p_action text, p_description text,
        p_field_changed text DEFAULT NULL, p_old_value text DEFAULT NULL,
        p_new_value text DEFAULT NULL, p_metadata jsonb DEFAULT '{}'::jsonb
      ) RETURNS void LANGUAGE plpgsql AS $f$ BEGIN END; $f$;
      GRANT USAGE ON SCHEMA public, auth TO authenticated;
      GRANT SELECT, INSERT, UPDATE, DELETE ON public.quotes, public.quote_items, public.quote_item_personalizations TO authenticated;
      GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;
      GRANT EXECUTE ON FUNCTION public.can_view_all_sales() TO authenticated;
      GRANT EXECUTE ON FUNCTION public.get_user_org_ids(uuid) TO authenticated;
      GRANT EXECUTE ON FUNCTION public.append_quote_history_note(uuid, text, text, text, text, text, jsonb) TO authenticated;
    `);
    const migration = await readFile(MIGRATION, "utf8");
    await client.query(migration);
    await executar(client);
  } finally {
    await client.end();
  }
}

async function comoVendedor(client, sql, params = []) {
  await client.query("SET ROLE authenticated");
  await client.query("SELECT set_config('test.uid', $1, false)", [SELLER]);
  try {
    return await client.query(sql, params);
  } finally {
    await client.query("RESET ROLE").catch(() => {});
  }
}

const cabecalho = (extra = {}) => JSON.stringify({
  client_name: "Cooperativa Teste",
  discount_percent: 0,
  discount_amount: 0,
  shipping_cost: 0,
  ...extra,
});

test("criacao grava os tributos informados, normalizados", { skip: semBanco }, async () => {
  await comBancoDescartavel(async (client) => {
    const salvo = await comoVendedor(
      client,
      "SELECT public.save_quote_atomic($1::jsonb, '[]'::jsonb) AS quote",
      [cabecalho({ taxes_included: ["  ICMS  ", "ICMS", ""], taxes_pending: ["ISS"] })],
    );
    const quote = salvo.rows[0].quote;
    assert.deepEqual(quote.taxes_included, ["ICMS"]);
    assert.deepEqual(quote.taxes_pending, ["ISS"]);

    const linha = await client.query("SELECT taxes_included, taxes_pending FROM public.quotes WHERE id = $1", [quote.id]);
    assert.deepEqual(linha.rows[0].taxes_included, ["ICMS"]);
    assert.deepEqual(linha.rows[0].taxes_pending, ["ISS"]);
  });
});

test("edicao troca os tributos e a edicao sem o campo nao apaga o que ja existia", { skip: semBanco }, async () => {
  await comBancoDescartavel(async (client) => {
    const criado = (await comoVendedor(
      client,
      "SELECT public.save_quote_atomic($1::jsonb, '[]'::jsonb) AS quote",
      [cabecalho({ taxes_included: ["ICMS"], taxes_pending: ["ISS"] })],
    )).rows[0].quote;

    const editado = (await comoVendedor(
      client,
      "SELECT public.save_quote_atomic($1::jsonb, '[]'::jsonb, $2::uuid, $3::integer) AS quote",
      [cabecalho({ taxes_included: ["ICMS-ST"], taxes_pending: [] }), criado.id, criado.row_version],
    )).rows[0].quote;
    assert.deepEqual(editado.taxes_included, ["ICMS-ST"]);
    assert.deepEqual(editado.taxes_pending, []);

    const semCampos = (await comoVendedor(
      client,
      "SELECT public.save_quote_atomic($1::jsonb, '[]'::jsonb, $2::uuid, $3::integer) AS quote",
      [cabecalho({}), editado.id, editado.row_version],
    )).rows[0].quote;
    assert.deepEqual(semCampos.taxes_included, ["ICMS-ST"]);
    assert.deepEqual(semCampos.taxes_pending, []);
  });
});

test("recusa tributo que nao seja texto ou acima de 64 caracteres", { skip: semBanco }, async () => {
  await comBancoDescartavel(async (client) => {
    for (const taxes of [[1, 2], ["x".repeat(65)]]) {
      await assert.rejects(
        () => comoVendedor(
          client,
          "SELECT public.save_quote_atomic($1::jsonb, '[]'::jsonb) AS quote",
          [cabecalho({ taxes_included: taxes })],
        ),
        /22023|tributo|texto/i,
      );
    }
  });
});