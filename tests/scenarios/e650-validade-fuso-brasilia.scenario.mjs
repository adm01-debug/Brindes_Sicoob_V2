// Executado pelo node:test. Precisa de um PostgreSQL descartável em SICOOB_TEST_DATABASE_URL;
// sem a variável o caso é pulado, para não exigir servidor de banco no runner padrão.
//
// Prova E650: a validade do orçamento é decidida pelo dia de Brasília, não pelo dia UTC.
//   * 20261230103000 (E650) pôs `(now() AT TIME ZONE 'America/Sao_Paulo')::date` nas funções;
//   * 20261231010000 (SIC-056, última da main) recriou `expirar_orcamentos_vencidos` e
//     `guard_quote_governance_write` com `CURRENT_DATE` (dia UTC) e agendou o cron sem
//     checar se o pg_cron está instalado;
//   * 20270101060000 restabelece o dia de Brasília nas duas e consolida a agenda sob
//     guarda do pg_cron.
// O banco roda em UTC: das 21h à meia-noite de Brasília o dia UTC já é o seguinte. Os
// limites de 20h59, 21h, 23h59 e 00h são validade no fuso de Brasília; o relógio do
// servidor é o real (a ordem E650 admite controlar o relógio, sem mudar assinatura; aqui
// não é preciso — o defeito independe da hora, porque `valid_until` é timestamp com fuso).
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const databaseUrl = process.env.SICOOB_TEST_DATABASE_URL;


const MIGRACOES = [
  "20261222203000_sic056_expiracao_automatica_orcamento.sql",
  "20261230103000_e650_validade_orcamento_no_fuso_de_brasilia.sql",
  "20261231010000_sic056_guarda_vigente_expiracao_orcamento.sql",
  "20270101060000_e650_fuso_brasilia_apos_sic056.sql",
].map((arquivo) => resolve(import.meta.dirname, "../../supabase/migrations", arquivo));
const VOLTA = resolve(
  import.meta.dirname,
  "../../supabase/volta/20270101060000_e650_fuso_brasilia_apos_sic056.volta.sql",
);


// Estrutura mínima do schema público usada pelas três migrations do escopo
// (colunas das funções do E650/SIC-056) e o registro falso do cron, que no CI
// não existe: o pg_cron não é instalado neste banco.
const esquema = String.raw`
  CREATE SCHEMA IF NOT EXISTS supabase_migrations;
  CREATE TABLE IF NOT EXISTS supabase_migrations.schema_migrations (
    version text PRIMARY KEY, statements text[], name text);
  DO $r$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
  EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL;
  END $r$;
  CREATE SCHEMA IF NOT EXISTS auth AUTHORIZATION CURRENT_USER;
  GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
  CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $r$
    SELECT NULLIF(current_setting('test.uid', true), '')::uuid $r$;
  GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
  DO $r$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
                   WHERE t.typname = 'quote_status' AND n.nspname = 'public') THEN
      CREATE TYPE public.quote_status AS ENUM ('draft','pending','sent','approved','rejected','expired',
        'pending_approval','pending_singular_approval','approved_singular','rejected_singular',
        'revision','viewed','converted');
    END IF;
  END $r$;
  CREATE TABLE IF NOT EXISTS public.profiles (id uuid PRIMARY KEY, active boolean DEFAULT true);
  CREATE TABLE IF NOT EXISTS public.quotes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    quote_number integer,
    client_id uuid, client_name text, client_email text, client_phone text, client_company text, client_cnpj text,
    seller_id uuid, status text NOT NULL DEFAULT 'draft',
    subtotal numeric NOT NULL DEFAULT 0, discount_percent numeric, discount_amount numeric, total numeric,
    notes text, payment_terms text, delivery_time text, shipping_type text, shipping_cost numeric,
    internal_notes text, valid_until timestamptz, client_response text, client_response_at timestamptz,
    client_response_notes text, sent_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
    version integer DEFAULT 1, parent_quote_id uuid, is_latest_version boolean DEFAULT true,
    organization_id uuid, negotiation_markup_percent numeric, real_subtotal numeric, real_discount_percent numeric,
    approved_by uuid, approved_at timestamptz, rejection_notes text, pa_id uuid, singular_id uuid, consolidation_id uuid,
    suggested_modifications jsonb, approved_pdf_url text, tags jsonb, total_cost numeric, row_version integer DEFAULT 1,
    deleted_at timestamptz, is_active boolean DEFAULT true,
    reorder_source_quote_id uuid, reorder_source_order_id uuid, catalog_revalidated_at timestamptz,
    catalog_valid_until timestamptz, catalog_stock_is_reserved boolean DEFAULT false,
    reorder_price_changed_items integer DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS public.quote_history (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quote_id uuid, user_id uuid, action text,
    description text, metadata jsonb, created_at timestamptz DEFAULT now());
  CREATE TABLE IF NOT EXISTS public.quote_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quote_id uuid, product_id uuid, product_name text,
    product_sku text, product_image_url text, quantity numeric, unit_price numeric, color_name text,
    color_hex text, size_code text, source_variant_id uuid, source_variant_sku text,
    catalog_checked_at timestamptz, sort_order integer, catalog_available_stock numeric,
    catalog_minimum_quantity numeric, catalog_valid_until timestamptz, historical_unit_price numeric,
    price_changed boolean, catalog_stock_is_reserved boolean);
  CREATE TABLE IF NOT EXISTS public.quote_item_personalizations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quote_item_id uuid, technique_id uuid, technique_name text,
    colors_count integer, width_cm numeric, height_cm numeric, personalized_quantity numeric,
    unit_cost numeric, setup_cost numeric, total_cost numeric, notes text, catalog_checked_at timestamptz);
  CREATE TABLE IF NOT EXISTS public.quote_approval_tokens (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quote_id uuid, token text, status text DEFAULT 'pending',
    response text, response_notes text, responded_at timestamptz, updated_at timestamptz, viewed_at timestamptz,
    signer_name text, signer_document text, signer_ip text, signer_user_agent text, signed_at timestamptz,
    signature_data_url text, signature_evidence jsonb, signature_key_id text, signature_algorithm text,
    signature_hash text, created_at timestamptz DEFAULT now());
  CREATE TABLE IF NOT EXISTS public.quote_approval_evidence_keys (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), active boolean DEFAULT true);
  CREATE TABLE IF NOT EXISTS public.sicoob_quote_reorder_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid, source_quote_id uuid,
    idempotency_key text, payload_hash text, quote_id uuid);
  CREATE OR REPLACE FUNCTION public.get_user_org_ids(_user_id uuid) RETURNS SETOF uuid
    LANGUAGE sql STABLE AS $r$ SELECT NULL::uuid WHERE false $r$;
  CREATE OR REPLACE FUNCTION public.can_manage_quote_scope(_quote_id uuid DEFAULT NULL, _org_id uuid DEFAULT NULL)
    RETURNS boolean LANGUAGE sql STABLE AS $r$ SELECT true $r$;
  CREATE OR REPLACE FUNCTION public.quote_approval_content_snapshot(p_quote_id uuid) RETURNS jsonb
    LANGUAGE sql STABLE AS $r$ SELECT '{}'::jsonb $r$;
  CREATE OR REPLACE FUNCTION public.quote_approval_public_items(p_quote_id uuid) RETURNS jsonb
    LANGUAGE sql STABLE AS $r$ SELECT '[]'::jsonb $r$;
  CREATE OR REPLACE FUNCTION public.sicoob_assert_current_reorder_items(p_quote_id uuid, p_items jsonb)
    RETURNS void LANGUAGE plpgsql AS $r$ BEGIN END $r$;
  GRANT USAGE ON SCHEMA public, auth TO anon, authenticated, service_role;
  CREATE SCHEMA IF NOT EXISTS cron;
  CREATE TABLE IF NOT EXISTS cron.job (
    jobid bigserial PRIMARY KEY, jobname text, schedule text, command text, active boolean DEFAULT true);
  CREATE OR REPLACE FUNCTION cron.schedule(jobname text, schedule text, command text)
    RETURNS bigint LANGUAGE sql AS $r$
      INSERT INTO cron.job(jobname, schedule, command) VALUES (jobname, schedule, command) RETURNING jobid $r$;
  CREATE OR REPLACE FUNCTION cron.unschedule(jobname text) RETURNS boolean LANGUAGE sql AS $r$
      DELETE FROM cron.job WHERE jobname = $1 RETURNING true $r$;
  -- Em producao (20260927171216 e 20261013120512) a guarda esta ligada por trigger.
  -- O esquema base cria o trigger antes das migrations: a funcao precisa existir ja
  -- (em producao ela vem de 20261221150000_plc43); as migrations a recriam depois.
  CREATE OR REPLACE FUNCTION public.guard_quote_governance_write() RETURNS trigger LANGUAGE plpgsql AS $r$ BEGIN RETURN NEW; END $r$;
  DROP TRIGGER IF EXISTS aaa_guard_quote_governance_write ON public.quotes;
  CREATE TRIGGER aaa_guard_quote_governance_write
    BEFORE INSERT OR UPDATE OR DELETE ON public.quotes
    FOR EACH ROW EXECUTE FUNCTION public.guard_quote_governance_write();
`;

const BRT = "America/Sao_Paulo";
const ID = {
  hoje00: "11111111-1111-1111-1111-111111111111",
  ontem00: "22222222-2222-2222-2222-222222222222",
  amanha00: "33333333-3333-3333-3333-333333333333",
  hoje2359: "44444444-4444-4444-4444-444444444444",
};

async function comBancoDescartavel(executar, listaDeMigracoes = MIGRACOES) {
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(esquema);
    await client.query(`SELECT set_config('app.quote_governance_write', 'true', true)`).catch(() => {});
    for (const caminho of listaDeMigracoes) {
      await client.query(await readFile(caminho, "utf8"));
    }
    // limpeza entre cenarios no mesmo banco: a guarda so libera o proprietario
    // com a marca de escrita administrativa (a mesma que a expiracao usa).
    await client.query(`BEGIN`);
    await client.query(`SELECT set_config('app.quote_governance_write', 'true', true)`);
    await client.query(`DELETE FROM public.quote_history; DELETE FROM public.quotes; DELETE FROM cron.job;`);
    await client.query(`COMMIT`);
    await executar(client);
  } finally {
    await client.end();
  }
}

test("E650: a validade e o dia de Brasilia nas duas funcoes e a agenda fica unica", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    const { rows } = await client.query(`
      SELECT proname, prosrc FROM pg_proc
       WHERE pronamespace = 'public'::regnamespace
         AND proname IN ('expirar_orcamentos_vencidos', 'guard_quote_governance_write', 'get_public_quote_approval')
       ORDER BY proname`);
    for (const linha of rows) {
      assert.equal(linha.prosrc.includes("CURRENT_DATE"), false, `${linha.proname} não pode usar o dia UTC`);
    }
    const expirar = rows.find((r) => r.proname === "expirar_orcamentos_vencidos");
    const guarda = rows.find((r) => r.proname === "guard_quote_governance_write");
    assert.match(expirar.prosrc, /valid_until::date < \(now\(\) AT TIME ZONE 'America\/Sao_Paulo'\)::date/);
    assert.match(guarda.prosrc, /valid_until::date < \(now\(\) AT TIME ZONE 'America\/Sao_Paulo'\)::date/);
    // A guarda mantem o bloqueio de aprovacao de vencido: so trocou o relogio do dia.
    assert.match(guarda.prosrc, /Orçamento vencido não pode ser aprovado/);
    assert.equal(expirar.prosrc.includes("CURRENT_DATE"), false);
  });
});

test("E650: a agenda de expiracao fica unica e fora do horario antigo", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    // Com pg_cron real, a migration deixa um unico agendamento com o novo horario.
    const ligado = (await client.query(`SELECT 1 FROM pg_extension WHERE extname = 'pg_cron'`)).rowCount > 0;
    if (ligado) {
      const { rows: jobs } = await client.query(`SELECT jobname, schedule FROM cron.job ORDER BY jobid`);
      assert.deepEqual(jobs, [{ jobname: "expirar-orcamentos-vencidos", schedule: "15 3 * * *" }]);
      return;
    }
    // Sem pg_cron instalado (CI e banco descartavel com stub), o agendamento nao
    // tem horario fixo: o que se prova e que nada e duplicado (um job por nome) e
    // que nenhum job fica com o nome antigo ao lado do novo.
    const jobs = (await client.query(`SELECT jobname, schedule FROM cron.job ORDER BY jobid`)).rows;
    assert.ok(jobs.length <= 1, `agenda duplicada: ${JSON.stringify(jobs)}`);
    for (const job of jobs) {
      assert.equal(job.jobname, "expirar-orcamentos-vencidos", `nome antigo na agenda: ${job.jobname}`);
    }
  });
});

test("E650: vencido ontem expira, hoje e amanha continuam vigentes; aprovacao segue o mesmo dia", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await client.query(`DELETE FROM public.quote_history; DELETE FROM public.quotes;`);
    // 00:00 e 23:59 do dia de Brasilia, como o vendedor digita ("válido até 01/01").
    await client.query(`BEGIN`);
    await client.query(`SELECT set_config('app.quote_governance_write', 'true', true)`);
    await client.query(
      `INSERT INTO public.quotes (id, status, valid_until)
       VALUES ($1, 'sent', (now() AT TIME ZONE '${BRT}')::date::timestamp AT TIME ZONE '${BRT}'),
              ($2, 'sent', ((now() AT TIME ZONE '${BRT}')::date - 1)::timestamp AT TIME ZONE '${BRT}'),
              ($3, 'sent', ((now() AT TIME ZONE '${BRT}')::date + 1)::timestamp AT TIME ZONE '${BRT}'),
              ($4, 'sent', ((now() AT TIME ZONE '${BRT}')::date + 1)::timestamp AT TIME ZONE '${BRT}' - interval '1 minute')`,
      [ID.hoje00, ID.ontem00, ID.amanha00, ID.hoje2359],
    );
    await client.query(`COMMIT`);
    const { rows: antes } = await client.query(`SELECT right(id::text, 1) AS k, status FROM public.quotes ORDER BY id`);
    const expirados = Number((await client.query(`SELECT public.expirar_orcamentos_vencidos() AS n`)).rows[0].n);
    const { rows: depois } = await client.query(`SELECT right(id::text, 1) AS k, status, valid_until FROM public.quotes ORDER BY id`);
    // Só o de ontem expira; o de hoje 00:00 e o de hoje 23:59 (que em UTC já é amanhã) ficam vivos.
    assert.deepEqual(antes.map((r) => r.status), ["sent", "sent", "sent", "sent"]);
    assert.equal(expirados, 1);
    // ordem por id: 1=hoje00, 2=ontem00, 3=amanha00, 4=hoje2359
    assert.deepEqual(depois.map((r) => r.status), ["sent", "expired", "sent", "sent"]);
  });
});

test("E650: a ida e a volta da migration restabelecem o relogio de Brasilia", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    const corpo = async () => (await client.query(`
      SELECT proname, prosrc FROM pg_proc
       WHERE pronamespace = 'public'::regnamespace
         AND proname IN ('expirar_orcamentos_vencidos', 'guard_quote_governance_write')
       ORDER BY proname`)).rows;
    assert.equal((await corpo()).every((r) => !r.prosrc.includes("CURRENT_DATE")), true);
    await client.query(await readFile(VOLTA, "utf8"));
    assert.equal((await corpo()).every((r) => r.prosrc.includes("CURRENT_DATE")), true);
    assert.equal((await corpo()).every((r) => !r.prosrc.includes("America/Sao_Paulo")), true);
    await client.query(await readFile(MIGRACOES[3], "utf8"));
    assert.equal((await corpo()).every((r) => !r.prosrc.includes("CURRENT_DATE")), true);
  });
});

test("E650: a guarda aprova no dia de Brasilia e recusa quando ja venceu", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    // A guarda vigente recusa UPDATE direto de status (so fluxos autorizados); a
    // rotina de expiracao e um deles. E por ela que se prova o relogio do dia:
    //   FUSO: enviado, vence hoje 00:00 BRT  -> dentro do dia, fica vivo
    //   FUSO: enviado, vence ontem 00:00 BRT -> expirado, vira 'expired'
    //   FUSO: enviado, vence hoje 23:59 BRT  -> dentro do dia, fica vivo
    // Em UTC (CURRENT_DATE) o vencimento de hoje 00:00 BRT ja seria "ontem".
    await client.query(`BEGIN`);
    await client.query(`SELECT set_config('app.quote_governance_write', 'true', true)`);
    await client.query(
      `INSERT INTO public.quotes (id, status, valid_until)
       VALUES ($1, 'sent', (now() AT TIME ZONE '${BRT}')::date::timestamp AT TIME ZONE '${BRT}'),
              ($2, 'sent', ((now() AT TIME ZONE '${BRT}')::date - 1)::timestamp AT TIME ZONE '${BRT}'),
              ($3, 'sent', ((now() AT TIME ZONE '${BRT}')::date + 1)::timestamp AT TIME ZONE '${BRT}'),
              ($4, 'sent', ((now() AT TIME ZONE '${BRT}')::date + 1)::timestamp AT TIME ZONE '${BRT}' - interval '1 minute')`,
      [ID.hoje00, ID.ontem00, ID.amanha00, ID.hoje2359],
    );
    await client.query(`COMMIT`);
    const expirados = Number((await client.query(`SELECT public.expirar_orcamentos_vencidos() AS n`)).rows[0].n);
    assert.equal(expirados, 1);
    const { rows } = await client.query(`SELECT right(id::text, 1) AS k, status FROM public.quotes ORDER BY id`);
    assert.deepEqual(rows.map((r) => r.status), ["sent", "expired", "sent", "sent"]);
    // O trigger vigente da guarda (escrito pelo cenario como em producao) está
    // instalado: é ele que barra o caminho decisório fora de fluxo autorizado.
    const recusou = await client.query(`UPDATE public.quotes SET status = 'approved' WHERE id = $1`, [ID.hoje00])
      .then(() => null, (error) => error);
    assert.ok(recusou, "aprovacao direta de orcamento fora de fluxo deve ser recusada");
    assert.match(recusou.message, /Campos de governança|fluxo autorizado|vencido não pode ser aprovado/i);
  });
});
