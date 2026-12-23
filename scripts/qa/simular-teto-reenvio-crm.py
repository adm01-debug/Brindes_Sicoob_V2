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

CREATE TABLE public.quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_number text,
  client_name text,
  company_name text,
  status public.quote_status NOT NULL DEFAULT 'draft',
  seller_id uuid,
  value numeric,
  shipping_type text,
  shipping_cost numeric,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.quote_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id uuid NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  product_name text,
  product_sku text,
  quantity integer,
  unit_price numeric,
  color_name text,
  sort_order integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.quote_item_personalizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_item_id uuid NOT NULL REFERENCES public.quote_items(id) ON DELETE CASCADE,
  technique_name text,
  total_cost numeric,
  setup_cost numeric,
  width_cm numeric,
  height_cm numeric,
  area_cm2 numeric,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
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
  currency text NOT NULL DEFAULT 'BRL' CHECK (currency ~ '^[A-Z]{3}$'),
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

-- PLC-42 renomeia seller_bitrix_map -> seller_crm_map; o harness cria o estado anterior.
CREATE TABLE public.seller_bitrix_map (
  email text PRIMARY KEY,
  bitrix_seller_id bigint NOT NULL,
  color_hex text,
  ativo boolean DEFAULT true,
  updated_by uuid
);

INSERT INTO auth.users (id, email) VALUES ('{SELLER}', 'vendedor@teste.local');
INSERT INTO public.quotes (id, quote_number, client_name, status, seller_id, value)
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
    if response.returncode != 0:
        print("DEBUG sync_once:", (response.stdout + response.stderr)[-800:])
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
    resultados = [sync_once() for _ in range(5)]
    checks["cinco_primeiras_passam"] = all(ok for ok, _ in resultados)
    checks["negocio_criado"] = sql(
        f"SELECT count(*) FROM public.crm_deals WHERE quote_id = '{QUOTE}'::uuid;"
    ).stdout.strip() == "1"
    checks["trilha_com_cinco_eventos"] = sql(
        f"""SELECT count(*) FROM public.quote_history
            WHERE quote_id = '{QUOTE}'::uuid
              AND action = 'crm_sync_success'
              AND metadata ->> 'channel' = 'crm_nativo';"""
    ).stdout.strip() == "5"

    # 3. a sexta e barrada
    sexta_ok, sexta_msg = sync_once()
    checks["sexta_barrada"] = (not sexta_ok) and "5 vezes no ultimo minuto" in sexta_msg

    # 4. tentativa barrada nao infla a contagem (senao a janela nunca abriria)
    checks["barrada_nao_conta"] = sql(
        f"""SELECT count(*) FROM public.quote_history
            WHERE quote_id = '{QUOTE}'::uuid AND action = 'crm_sync_success';"""
    ).stdout.strip() == "5"
    checks["negocio_nao_duplicou"] = sql(
        f"SELECT count(*) FROM public.crm_deals WHERE quote_id = '{QUOTE}'::uuid;"
    ).stdout.strip() == "1"

    # 5. janela corre: envelheco a trilha em 61s e a chamada volta a passar
    sql(f"""UPDATE public.quote_history
              SET created_at = now() - interval '61 seconds'
            WHERE quote_id = '{QUOTE}'::uuid;""")
    setima_ok, setima_msg = sync_once()
    checks["reabre_depois_de_60s"] = setima_ok

    # 6. o teto e por orcamento: outro orcamento nao herda a contagem
    outro = "44444444-4444-4444-8444-444444444444"
    sql(f"""INSERT INTO public.quotes (id, quote_number, client_name, status, seller_id, value)
            VALUES ('{outro}', 'ORC-002', 'Outro Cliente', 'approved', '{SELLER}', 500);
            INSERT INTO public.quote_history (quote_id, user_id, action, metadata)
            SELECT '{outro}'::uuid, '{SELLER}'::uuid, 'crm_sync_success',
                   jsonb_build_object('channel', 'crm_nativo')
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
    sql(f"""INSERT INTO public.quotes (id, quote_number, client_name, status, seller_id, value)
            VALUES ('{terceiro}', 'ORC-003', 'Terceiro', 'sent', '{SELLER}', 300);
            INSERT INTO public.quote_history (quote_id, user_id, action, metadata)
            SELECT '{terceiro}'::uuid, '{SELLER}'::uuid, 'crm_sync_success',
                   jsonb_build_object('channel', 'bitrix_legado')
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
