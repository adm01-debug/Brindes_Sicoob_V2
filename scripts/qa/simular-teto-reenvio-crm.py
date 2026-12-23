"""Prova o teto de reenvio do CRM nativo (PLC-66) em PostgreSQL descartavel.

Cenario: a RPC `sync_quote_to_crm` aceita no maximo 5 efetivacoes por orcamento
em 60 segundos. Antes da PLC-66 nao havia teto nenhum: o cliente podia chamar
quantas vezes quisesse (aba recarregada, duas abas, script direto).

Sem rede, sem Docker Compose: so o postgres descartavel do postgres_ready.
"""

from pathlib import Path
import json
import subprocess
import uuid

from postgres_ready import start_supabase_postgres, wait_for_postgres


ROOT = Path(__file__).resolve().parents[2]
CONTAINER = "sicoob-crm-rate-" + uuid.uuid4().hex[:10]
MIGRATION_PLC42 = ROOT / "supabase/migrations/20261221120000_plc42_crm_nativo_substitui_bitrix24.sql"
MIGRATION_PLC66 = ROOT / "supabase/migrations/20261223120000_plc66_teto_de_reenvio_no_crm_nativo.sql"
SELLER = "11111111-1111-4111-8111-111111111111"
QUOTE = "33333333-3333-4333-8333-333333333333"


def command(args, *, stdin=None, check=True):
    return subprocess.run(args, input=stdin, text=True, capture_output=True, check=check)


def sql(statement, *, check=True):
    response = command(
        [
            "docker", "exec", "-i", CONTAINER, "psql", "-U", "supabase_admin",
            "-d", "sicoob_simulation", "-X", "-qAt", "-v", "ON_ERROR_STOP=1",
        ],
        stdin=statement,
        check=False,
    )
    if check and response.returncode:
        raise RuntimeError(response.stderr.strip())
    return response


SCHEMA = f"""
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role BYPASSRLS; END IF;
END $$;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
CREATE FUNCTION public.can_manage_connections(p_user uuid) RETURNS boolean
  LANGUAGE sql STABLE AS $$ SELECT false $$;

CREATE TYPE public.quote_status AS ENUM ('draft', 'sent', 'viewed', 'approved', 'approved_singular', 'rejected');

-- quotes espelha a tabela real (supabase/schema-baseline.sql); o teste do teto
-- nao pode rodar sobre uma coluna inventada.
CREATE TABLE public.quotes (
    id uuid DEFAULT gen_random_uuid() NOT NULL PRIMARY KEY,
    quote_number text DEFAULT ''::text NOT NULL,
    client_id text,
    client_name text,
    client_email text,
    client_phone text,
    client_company text,
    client_cnpj text,
    seller_id uuid NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    subtotal numeric DEFAULT 0 NOT NULL,
    discount_percent numeric DEFAULT 0 NOT NULL,
    discount_amount numeric DEFAULT 0 NOT NULL,
    total numeric DEFAULT 0 NOT NULL,
    notes text,
    payment_terms text,
    delivery_time text,
    shipping_type text,
    shipping_cost numeric DEFAULT 0,
    internal_notes text,
    valid_until timestamp with time zone,
    bitrix_deal_id text,
    bitrix_quote_id text,
    synced_to_bitrix boolean DEFAULT false,
    synced_at timestamp with time zone,
    client_response text,
    client_response_at timestamp with time zone,
    client_response_notes text,
    sent_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    parent_quote_id uuid,
    is_latest_version boolean DEFAULT true NOT NULL,
    organization_id uuid,
    negotiation_markup_percent numeric(5,2) DEFAULT 0 NOT NULL,
    real_subtotal numeric(12,2),
    real_discount_percent numeric(5,2),
    approved_by uuid,
    approved_at timestamp with time zone,
    rejection_notes text,
    pa_id uuid,
    singular_id uuid,
    consolidation_id uuid,
    suggested_modifications jsonb,
    approved_pdf_url text,
    tags text[] DEFAULT '{{}}'::text[],
    total_cost numeric DEFAULT 0,
    row_version integer DEFAULT 1 NOT NULL,
    deleted_at timestamp with time zone,
    is_active boolean DEFAULT true,
    reorder_source_order_id uuid,
    reorder_source_quote_id uuid,
    catalog_revalidated_at timestamp with time zone,
    catalog_valid_until timestamp with time zone,
    catalog_stock_is_reserved boolean DEFAULT false NOT NULL,
    reorder_price_changed_items integer DEFAULT 0 NOT NULL,
    taxes_included text[] DEFAULT '{{}}'::text[] NOT NULL,
    taxes_pending text[] DEFAULT '{{}}'::text[] NOT NULL,
    tax_note text,
    bitrix_sync_status text DEFAULT 'pending'::text NOT NULL,
    bitrix_sync_attempts integer DEFAULT 0 NOT NULL,
    bitrix_sync_last_error text,
    bitrix_sync_next_retry_at timestamp with time zone
);


CREATE TABLE public.quote_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    quote_id uuid NOT NULL,
    product_id text,
    product_name text NOT NULL,
    product_sku text,
    product_image_url text,
    quantity integer DEFAULT 1 NOT NULL,
    unit_price numeric DEFAULT 0 NOT NULL,
    subtotal numeric,
    color_name text,
    color_hex text,
    notes text,
    sort_order integer DEFAULT 0,
    display_order integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    kit_group_id text,
    kit_name text,
    size_code text,
    gender text,
    price_confirmed_at timestamp with time zone,
    unit_cost numeric DEFAULT 0,
    source_variant_id text,
    source_variant_sku text,
    catalog_checked_at timestamp with time zone,
    catalog_available_stock integer,
    catalog_minimum_quantity integer,
    catalog_valid_until timestamp with time zone,
    historical_unit_price numeric(14,4),
    price_changed boolean DEFAULT false NOT NULL,
    catalog_stock_is_reserved boolean DEFAULT false NOT NULL,
    CONSTRAINT quote_items_catalog_minimum_check CHECK (((catalog_minimum_quantity IS NULL) OR (catalog_minimum_quantity > 0))),
    CONSTRAINT quote_items_catalog_not_reservation_check CHECK ((catalog_stock_is_reserved IS FALSE)),
    CONSTRAINT quote_items_catalog_stock_check CHECK (((catalog_available_stock IS NULL) OR (catalog_available_stock >= 0))),
    CONSTRAINT quote_items_historical_price_check CHECK (((historical_unit_price IS NULL) OR (historical_unit_price >= (0)::numeric)))
);

CREATE TABLE public.quote_item_personalizations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    quote_item_id uuid NOT NULL,
    technique_id text,
    technique_name text,
    colors_count integer DEFAULT 1,
    positions_count integer DEFAULT 1,
    area_cm2 numeric,
    width_cm numeric,
    height_cm numeric,
    personalized_quantity integer,
    setup_cost numeric DEFAULT 0,
    unit_cost numeric DEFAULT 0,
    total_cost numeric DEFAULT 0,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    catalog_checked_at timestamp with time zone
);

CREATE TABLE public.quote_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id uuid NOT NULL,
  user_id uuid,
  action text NOT NULL,
  description text,
  field_changed text,
  old_value text,
  new_value text,
  metadata jsonb DEFAULT '{{}}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.crm_deals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id uuid UNIQUE REFERENCES public.quotes(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 200),
  company_id text CHECK (company_id IS NULL OR length(btrim(company_id)) BETWEEN 1 AND 120),
  company_name text,
  value numeric NOT NULL DEFAULT 0 CHECK (value >= 0),
  currency text NOT NULL DEFAULT 'BRL' CHECK (currency ~ '^[A-Z]{{3}}$'),
  stage text NOT NULL DEFAULT 'novo'
    CHECK (stage IN ('novo', 'em_negociacao', 'proposta_enviada', 'ganho', 'perdido')),
  close_date date,
  comments text,
  seller_email text CHECK (seller_email IS NULL OR seller_email = lower(btrim(seller_email))),
  seller_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  seller_color text CHECK (seller_color IS NULL OR seller_color ~ '^#[0-9A-Fa-f]{6}$'),
  products jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(products) = 'array'),
  freight jsonb CHECK (freight IS NULL OR jsonb_typeof(freight) = 'object'),
  discount_percent numeric CHECK (discount_percent IS NULL OR (discount_percent >= 0 AND discount_percent <= 100)),
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- pg_cron nao existe no banco descartavel; a PLC-42 consulta cron.job para
-- desagendar os jobs do Bitrix. Schema vazio basta para o bloco nao falhar.
CREATE SCHEMA IF NOT EXISTS cron;
CREATE TABLE IF NOT EXISTS cron.job (jobid bigint, jobname text);

-- Tabelas legadas que a PLC-42 apenas audita no relatorio final; o harness as
-- cria vazias para o bloco de medicao nao quebrar.
CREATE TABLE IF NOT EXISTS public.bitrix_clients (id bigint, updated_at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS public.bitrix_deals (id bigint);
CREATE TABLE IF NOT EXISTS public.bitrix_sync_logs (id bigint);
CREATE TABLE IF NOT EXISTS public.external_connections (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
CREATE TABLE IF NOT EXISTS public.quote_history_seq (id bigint);

-- Via autorizada de escrita na trilha (SECURITY DEFINER, igual ao banco real):
-- a tabela quote_history nao tem policy de INSERT para o papel authenticated.
CREATE OR REPLACE FUNCTION public.append_quote_history_note(
  p_quote_id uuid, p_action text, p_description text,
  p_field_changed text DEFAULT NULL, p_old_value text DEFAULT NULL,
  p_new_value text DEFAULT NULL, p_metadata jsonb DEFAULT '{{}}'::jsonb
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $fn$
DECLARE
  v_actor_id uuid := auth.uid();
  v_history_id uuid;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Autenticacao necessaria.';
  END IF;
  IF p_action NOT IN (
    'created', 'updated', 'item_added', 'item_removed', 'item_updated',
    'pdf_generated', 'pdf_exported_bulk', 'sync_started', 'sync_error',
    'sync_success', 'note'
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Tipo de anotacao nao permitido.';
  END IF;
  INSERT INTO public.quote_history (
    quote_id, user_id, action, description, field_changed, old_value, new_value, metadata
  ) VALUES (
    p_quote_id, v_actor_id, p_action, left(p_description, 2000),
    p_field_changed, p_old_value, p_new_value, COALESCE(p_metadata, '{{}}'::jsonb)
  ) RETURNING id INTO v_history_id;
  RETURN v_history_id;
END;
$fn$;

GRANT EXECUTE ON FUNCTION public.append_quote_history_note(uuid, text, text, text, text, text, jsonb) TO authenticated;

-- PLC-42 renomeia seller_bitrix_map -> seller_crm_map; o harness cria o estado anterior.
CREATE TABLE public.seller_bitrix_map (
  email text PRIMARY KEY,
  bitrix_seller_id bigint NOT NULL,
  color_hex text,
  ativo boolean DEFAULT true,
  updated_by uuid
);

INSERT INTO auth.users (id, email) VALUES ('{SELLER}', 'vendedor@teste.local');
INSERT INTO public.quotes (id, quote_number, client_name, status, seller_id, total)
  VALUES ('{QUOTE}', 'ORC-001', 'Cliente Teste', 'sent', '{SELLER}', 1000);
"""


def sync_once():
    """Chama a RPC como o vendedor dono; devolve (ok, mensagem)."""
    response = sql(f"""
      BEGIN;
      SELECT set_config('request.jwt.claim.sub', '{SELLER}', true);
      SET LOCAL ROLE authenticated;
      SELECT public.sync_quote_to_crm('{QUOTE}'::uuid)::text;
      COMMIT;
    """, check=False)
    return response.returncode == 0, (response.stdout + response.stderr).strip()


checks = {}
try:
    start_supabase_postgres(command, CONTAINER)
    wait_for_postgres(command, CONTAINER)
    command([
        "docker", "exec", CONTAINER, "createdb", "-U", "supabase_admin",
        "--template=template0", "sicoob_simulation",
    ])
    sql(SCHEMA)

    # 1. as duas migrations aplicam; a PLC-66 tem de entrar limpa
    sql(MIGRATION_PLC42.read_text(encoding="utf-8"), check=False)
    sql(MIGRATION_PLC66.read_text(encoding="utf-8"))
    checks["plc66_aplica"] = True

    # 2. as 5 primeiras chamadas passam e criam/atualizam o negocio
    # Cada reenvio so entra na trilha quando a foto (snapshot) do orcamento muda;
    # reenviar o mesmo estado nao conta. Por isso o valor muda a cada chamada.
    resultados = []
    for i in range(5):
        sql(f"UPDATE public.quotes SET total = {1000 + i}, updated_at = now() WHERE id = '{QUOTE}'::uuid;")
        resultados.append(sync_once())
    checks["cinco_primeiras_passam"] = all(ok for ok, _ in resultados)
    sql(f"""
    CREATE OR REPLACE FUNCTION public.zz_probe() RETURNS text LANGUAGE plpgsql AS $p$
    DECLARE v_deal public.crm_deals%ROWTYPE; v_snap jsonb;
    BEGIN
      SELECT * INTO v_deal FROM public.crm_deals WHERE quote_id = '{QUOTE}'::uuid;
      v_snap := jsonb_build_object('value', v_deal.value, 'freight', v_deal.freight);
      RETURN 'value_diff=' || (v_deal.value IS DISTINCT FROM (v_snap ->> 'value')::numeric)::text
          || ' nvl=' || (v_deal.value IS DISTINCT FROM ((v_snap ->> 'value')::numeric))::text
          || ' raw=' || (v_snap ->> 'value');
    END $p$;""")
    print("INSP6:", sql("SELECT public.zz_probe();").stdout.strip())
    print("INSP5:", sql(f"SELECT total::text FROM public.quotes WHERE id = '{QUOTE}'::uuid;").stdout.strip())
    print("INSP4:", [msg.splitlines()[-1] for _, msg in resultados])
    checks["negocio_criado"] = sql(
        f"SELECT count(*) FROM public.crm_deals WHERE quote_id = '{QUOTE}'::uuid;"
    ).stdout.strip() == "1"
    checks["trilha_com_cinco_eventos"] = sql(
        f"""SELECT count(*) FROM public.quote_history
            WHERE quote_id = '{QUOTE}'::uuid
              AND action = 'sync_success'
              AND metadata ->> 'channel' = 'crm_nativo';"""
    ).stdout.strip() == "5"


    print("INSP3:", sql(f"""
      SELECT 'title=' || (d.title IS DISTINCT FROM ('Orcamento ' || (SELECT quote_number FROM public.quotes WHERE id = '{QUOTE}'::uuid) || ' - Cliente Teste'))::text
          || ' value=' || (d.value IS DISTINCT FROM (SELECT total FROM public.quotes WHERE id = '{QUOTE}'::uuid))::text
          || ' company=' || (d.company_name IS DISTINCT FROM NULL)::text
          || ' prods=' || (d.products IS DISTINCT FROM '[]'::jsonb)::text
          || ' frete=' || (d.freight IS DISTINCT FROM '{{"type": null, "value": 0}}'::jsonb)::text
          || ' email=' || (d.seller_email IS DISTINCT FROM 'vendedor@teste.local')::text
          || ' color=' || (d.seller_color IS DISTINCT FROM NULL)::text
          || ' seller=' || (d.seller_user_id IS DISTINCT FROM '{SELLER}'::uuid)::text
      FROM public.crm_deals d WHERE d.quote_id = '{QUOTE}'::uuid;""").stdout.strip())
    print("INSP2:", sql(f"SELECT d.value::text, (SELECT total::text FROM public.quotes WHERE id = '{QUOTE}'::uuid), d.freight::text FROM public.crm_deals d WHERE d.quote_id = '{QUOTE}'::uuid;").stdout.strip(),
          sql(f"SELECT count(*)::text FROM public.crm_deals;").stdout.strip())
    print("INSP:", sql(f"SELECT action || '|' || COALESCE(metadata::text,'-') FROM public.quote_history WHERE quote_id = '{QUOTE}'::uuid ORDER BY created_at;").stdout.strip().splitlines()[:6])

    # 3. a sexta e barrada
    sexta_ok, sexta_msg = sync_once()
    checks["sexta_barrada"] = (not sexta_ok) and "5 vezes no ultimo minuto" in sexta_msg

    # 4. tentativa barrada nao infla a contagem (senao a janela nunca abriria)
    checks["barrada_nao_conta"] = sql(
        f"""SELECT count(*) FROM public.quote_history
            WHERE quote_id = '{QUOTE}'::uuid AND action = 'sync_success';"""
    ).stdout.strip() == "5"
    checks["negocio_nao_duplicou"] = sql(
        f"SELECT count(*) FROM public.crm_deals WHERE quote_id = '{QUOTE}'::uuid;"
    ).stdout.strip() == "1"

    # 5. janela corre: envelheco a trilha em 61s e a chamada volta a passar
    sql(f"""UPDATE public.quote_history
              SET created_at = now() - interval '61 seconds'
            WHERE quote_id = '{QUOTE}'::uuid;""")
    sql(f"UPDATE public.quotes SET total = 2000, updated_at = now() WHERE id = '{QUOTE}'::uuid;")
    setima_ok, setima_msg = sync_once()
    checks["reabre_depois_de_60s"] = setima_ok

    # 6. o teto e por orcamento: outro orcamento nao herda a contagem
    outro = "44444444-4444-4444-8444-444444444444"
    # set_config de terceiro argumento true so vale dentro da transacao: cada
    # statement roda isolado aqui, entao a sessao inteira recebe o vendedor.
    sql(f"""SET request.jwt.claim.sub = '{SELLER}';
            INSERT INTO public.quotes (id, quote_number, client_name, status, seller_id, total)
            VALUES ('{outro}', 'ORC-002', 'Outro Cliente', 'approved', '{SELLER}', 500);
            SELECT public.append_quote_history_note('{outro}'::uuid, 'sync_success', 'Sincronizado com o CRM', NULL, NULL, NULL,
                   jsonb_build_object('channel', 'crm_nativo'))
              FROM generate_series(1, 5);""")
    response = sql(f"""
      BEGIN;
      SELECT set_config('request.jwt.claim.sub', '{SELLER}', true);
      SET LOCAL ROLE authenticated;
      SELECT public.sync_quote_to_crm('{outro}'::uuid)::text;
      COMMIT;
    """, check=False)
    checks["teto_por_orcamento"] = response.returncode != 0 and "5 vezes" in (response.stdout + response.stderr)

    # 7. sincronizacao de canal antigo nao consome o teto
    terceiro = "55555555-5555-4555-8555-555555555555"
    sql(f"""SET request.jwt.claim.sub = '{SELLER}';
            INSERT INTO public.quotes (id, quote_number, client_name, status, seller_id, total)
            VALUES ('{terceiro}', 'ORC-003', 'Terceiro', 'sent', '{SELLER}', 300);
            SELECT public.append_quote_history_note('{terceiro}'::uuid, 'sync_success', 'Sincronizado pelo canal legado', NULL, NULL, NULL,
                   jsonb_build_object('channel', 'bitrix_legado'))
              FROM generate_series(1, 9);""")
    response = sql(f"""
      BEGIN;
      SELECT set_config('request.jwt.claim.sub', '{SELLER}', true);
      SET LOCAL ROLE authenticated;
      SELECT public.sync_quote_to_crm('{terceiro}'::uuid)::text;
      COMMIT;
    """, check=False)
    checks["canal_legado_nao_conta"] = response.returncode == 0

    failed = [name for name, passed in checks.items() if not passed]
    print(json.dumps({"checks": checks, "failed": failed}, ensure_ascii=False, indent=2))
    if failed:
        raise SystemExit(1)
finally:
    command(["docker", "rm", "-f", CONTAINER], check=False)
