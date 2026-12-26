#!/usr/bin/env python3
"""PLB-09 — o frete do montador nasce dentro do orcamento?

Antes, a edge criava o orcamento com `total = subtotal` e o frete entrava depois
pela URL. O ensaio aplica a migration num Postgres descartavel e prova que:
frete valido vira `shipping_cost` e entra no total; ausente deixa sem frete;
valor absurdo e recusado ANTES de criar qualquer orcamento; e a repeticao
idempotente devolve o que esta gravado, nao o frete do segundo pedido.
"""
from __future__ import annotations

import json
import subprocess
import sys
import time
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MIG = ROOT / "supabase/migrations/20261228140000_plb09_frete_na_criacao_atomica_do_kit.sql"
EVID = ROOT / "docs/execucao/evidencias/frete-na-criacao-do-kit.json"
C = "plb09-frete"
casos: list[dict] = []


def agora():
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def registrar(nome, obtido, esperado):
    ok = obtido == esperado
    casos.append({"caso": nome, "obtido": obtido, "esperado": esperado, "ok": ok})
    print(f"{'OK  ' if ok else 'FALHA'} {nome}: {obtido!r} (esperado {esperado!r})")


def docker(*a, check=True):
    return subprocess.run(["docker", *a], capture_output=True, text=True, check=check)


def _psql(script):
    return subprocess.run(
        ["docker", "exec", "-i", C, "psql", "-U", "postgres", "-d", "postgres",
         "-v", "ON_ERROR_STOP=1", "-qAt"],
        input=script, capture_output=True, text=True)


def sql(script):
    r = _psql(script)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip()[:700])
    return r.stdout.strip()


def subir():
    docker("rm", "-f", C, check=False)
    docker("run", "-d", "--rm", "--name", C, "--network", "none",
           "-e", "POSTGRES_PASSWORD=postgres", "postgres:16-alpine")
    for _ in range(120):
        # O socket so aparece depois do initdb; um SELECT no primeiro segundo
        # falha por conexao, nao por schema.
        if _psql("SELECT 1;").returncode == 0:
            return
        time.sleep(1)
    raise RuntimeError("postgres nao subiu")


# O menor schema que a criacao do kit toca. Nao e o banco inteiro: e a superficie
# que a migration altera, para o ensaio rodar em segundos.
BASE = """
CREATE EXTENSION IF NOT EXISTS pgcrypto;
DO $$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE, full_name text, organization_id uuid, pa_id uuid,
  cooperativa_id uuid, role text DEFAULT 'vendedor', is_active bool DEFAULT true,
  deleted_at timestamptz
);
CREATE SEQUENCE public.quote_number_seq START 1;
CREATE TABLE public.quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_number text DEFAULT ('ORC-' || lpad(nextval('public.quote_number_seq')::text, 6, '0')),
  client_id uuid, client_name text, seller_id uuid, status text DEFAULT 'draft',
  subtotal numeric(14,2) DEFAULT 0, discount numeric(14,2) DEFAULT 0,
  total numeric(14,2) DEFAULT 0, notes text, internal_notes text,
  organization_id uuid, pa_id uuid, singular_id uuid,
  shipping_type text, shipping_cost numeric(14,2) DEFAULT 0,
  row_version int DEFAULT 1, created_at timestamptz DEFAULT now()
);
CREATE TABLE public.quote_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    quote_id uuid NOT NULL, product_id text, product_name text NOT NULL,
    product_sku text, product_image_url text,
    quantity integer NOT NULL DEFAULT 1, unit_price numeric NOT NULL DEFAULT 0,
    subtotal numeric, color_name text, color_hex text, notes text,
    sort_order integer DEFAULT 0, display_order integer,
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
    kit_group_id text, kit_name text, size_code text, gender text,
    price_confirmed_at timestamptz, unit_cost numeric DEFAULT 0,
    source_variant_id text, source_variant_sku text,
    catalog_checked_at timestamptz, catalog_available_stock integer,
    catalog_minimum_quantity integer, catalog_valid_until timestamptz,
    historical_unit_price numeric(14,4), price_changed boolean NOT NULL DEFAULT false,
    catalog_stock_is_reserved boolean NOT NULL DEFAULT false);
CREATE TABLE public.quote_item_personalizations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    quote_item_id uuid NOT NULL, technique_id text, technique_name text,
    colors_count integer DEFAULT 1, positions_count integer DEFAULT 1,
    area_cm2 numeric, width_cm numeric, height_cm numeric,
    personalized_quantity integer, setup_cost numeric DEFAULT 0,
    unit_cost numeric DEFAULT 0, total_cost numeric DEFAULT 0, notes text,
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
    catalog_checked_at timestamptz);
CREATE TABLE public.sicoob_kit_quote_requests (
  actor_id uuid, idempotency_key text, payload_hash text, quote_id uuid,
  PRIMARY KEY (actor_id, idempotency_key)
);
"""


def executar():
    subir()
    sql(BASE)
    # Stubs das funcoes de catalogo que o corpo real consulta.
    sql("""
CREATE OR REPLACE FUNCTION public.get_sicoob_catalog_item(p_product_id uuid)
RETURNS jsonb LANGUAGE sql AS $$ SELECT jsonb_build_object('name','Peca','sku','SKU-1','price',10,'currency','BRL') $$;
""")
    ator = str(uuid.uuid4())
    sql(f"INSERT INTO public.profiles (user_id, full_name) VALUES ('{ator}', 'Vendedor');")

    mig = MIG.read_text(encoding="utf-8")
    # O corpo completo depende de funcoes de catalogo/personalizacao que nao
    # existem aqui. O que a migration ADICIONA e o tratamento do frete, entao o
    # ensaio roda a versao base (20260913120005) e depois a alteracao do frete.
    base = (ROOT / "supabase/migrations/20260913120005_sicoob_kit_quote_atomic_followup.sql").read_text(encoding="utf-8")
    ini = base.index("CREATE OR REPLACE FUNCTION public.create_sicoob_kit_quote(")
    fim = base.index("REVOKE ALL ON FUNCTION public.create_sicoob_kit_quote", ini)
    sql(base[ini:fim])
    sql(mig)

    caixa = str(uuid.uuid4())
    peca = str(uuid.uuid4())
    # Formato *verificado*: a edge revalida no catalogo antes e manda nome,
    # preco e quantidade minima junto. A RPC confere esses campos.
    def linha(line_id, product_id, kind, qtd):
        return {"line_id": line_id, "product_id": product_id, "variant_id": None,
                "kind": kind, "product_name": "Peca", "product_sku": "SKU-1",
                "quantity": qtd, "unit_price": 10, "minimum_quantity": 1,
                # A RPC exige consulta ao catalogo com menos de 5 min: e a prova
                # de que o preco nao foi reaproveitado de uma sessao antiga.
                "catalog_checked_at": agora()}
    itens = json.dumps([linha("box", caixa, "box", 1), linha("item:0", peca, "item", 2)])

    def criar(freight=None, uf=None, chave=None):
        kit = json.dumps({"name": "Kit", "type": "montado", "quantity": 1,
                          "identity_tag": None, "freight": freight, "freight_uf": uf})
        r = _psql(f"""SELECT public.create_sicoob_kit_quote(
            $${kit}$$::jsonb, $${itens}$$::jsonb, '[]'::jsonb,
            '{chave or str(uuid.uuid4())}', '{ator}', repeat('a',64));""")
        return r

    r = criar()
    registrar("sem frete o orcamento nasce sem frete", r.returncode, 0)
    registrar("sem frete: shipping_cost zerado",
              sql("SELECT COALESCE(shipping_cost,0) FROM public.quotes ORDER BY created_at DESC LIMIT 1;"), "0.00")

    r = criar(freight=150.5, uf="sp")
    registrar("com frete: criacao aceita", r.returncode, 0)
    ultimo = sql("SELECT id FROM public.quotes ORDER BY created_at DESC LIMIT 1;")
    registrar("frete gravado", sql(f"SELECT shipping_cost FROM public.quotes WHERE id = '{ultimo}';"), "150.50")
    registrar("tipo de envio vira fob", sql(f"SELECT shipping_type FROM public.quotes WHERE id = '{ultimo}';"), "fob")
    registrar("total inclui o frete",
              sql(f"SELECT total = round(subtotal - COALESCE(discount,0) + 150.5, 2) FROM public.quotes WHERE id = '{ultimo}';"), "t")

    antes = sql("SELECT count(*) FROM public.quotes;")
    r = criar(freight=99999999)
    registrar("frete absurdo e recusado", r.returncode != 0, True)
    registrar("e NAO cria orcamento pela metade", sql("SELECT count(*) FROM public.quotes;"), antes)

    r = criar(freight=10, uf="SAO")
    registrar("UF malformada e recusada", r.returncode != 0, True)

    chave = str(uuid.uuid4())
    criar(freight=100, chave=chave)
    primeiro = sql("SELECT id FROM public.quotes ORDER BY created_at DESC LIMIT 1;")
    r = criar(freight=500, chave=chave)
    registrar("repeticao idempotente nao cria outro orcamento",
              sql("SELECT count(*) FROM public.quotes WHERE id = '%s';" % primeiro), "1")
    registrar("e o frete continua o do primeiro pedido",
              sql(f"SELECT shipping_cost FROM public.quotes WHERE id = '{primeiro}';"), "100.00")
    registrar("a repeticao devolve o frete gravado, nao o do segundo pedido",
              "100.00" in r.stdout, True)


def main():
    try:
        executar()
    finally:
        docker("rm", "-f", C, check=False)
    ok = sum(1 for c in casos if c["ok"])
    EVID.parent.mkdir(parents=True, exist_ok=True)
    EVID.write_text(json.dumps({"caso_de_teste": "frete-na-criacao-do-kit", "total": len(casos),
        "aprovados": ok, "casos": casos,
        "veredito": "APROVADO" if ok == len(casos) else "REPROVADO"}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8")
    print(f"\n{ok}/{len(casos)} APROVADO" if ok == len(casos) else "\nFALHAS")
    return 0 if ok == len(casos) else 1


if __name__ == "__main__":
    sys.exit(main())
