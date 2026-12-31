#!/usr/bin/env python3
"""PLA-T061 — prova que editar um kit não apaga o que ele era.

Antes desta trilha, `kit_templates` guardava uma única linha com `items_data`:
editar sobrescrevia. O item que saía do kit desaparecia, e um orçamento antigo
não podia mais ser explicado. Este simulador roda em PostgreSQL descartável e
prova o comportamento que o negócio exige:

  1. criar o kit gera a versão 1;
  2. editar gera a versão 2 (a 1 continua intacta, com o preço antigo);
  3. o item que saiu é registrado como `saiu`;
  4. o item que entrou é registrado como `entrou`;
  5. mudar quantidade é registrado como `quantidade`, não como entrada/saída;
  6. mudar preço é registrado como `preco`;
  7. editar campo que não é conteúdo (cor) NÃO cria versão nova;
  8. o cliente autenticado lê a trilha mas não escreve nela.
"""

from pathlib import Path
import subprocess
import uuid

from evidencia import gravar as gravar_evidencia
from postgres_ready import wait_for_postgres


ROOT = Path(__file__).resolve().parents[2]
CONTAINER = "pla-t061-" + uuid.uuid4().hex[:10]
MIGRATION = ROOT / "supabase/migrations/20261227120000_pla_t061_versionamento_de_kits.sql"
EVIDENCE = ROOT / "docs/execucao/evidencias/versionamento-kits.json"

KIT = "11111111-1111-4000-8000-000000000001"

SETUP = f"""
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS 'SELECT NULL::uuid';
CREATE TABLE public.kit_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  items_data jsonb NOT NULL DEFAULT '[]'::jsonb,
  personalization_data jsonb NOT NULL DEFAULT '{{}}'::jsonb,
  box_data jsonb,
  total_price numeric NOT NULL DEFAULT 0,
  volume_usage_percent numeric NOT NULL DEFAULT 0,
  color text NOT NULL DEFAULT '#3B82F6',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
INSERT INTO public.kit_templates (id, name, items_data, total_price) VALUES
 ('{KIT}', 'Kit Caneca',
  '[{{"id":"caneca","quantity":10,"unit_price":20}},{{"id":"lapis","quantity":50,"unit_price":2}}]'::jsonb,
  300),
 ('22222222-2222-4000-8000-000000000002', 'Kit Simples', '[]'::jsonb, 0);
"""

V1 = f"SELECT versao FROM public.kit_template_versions WHERE kit_template_id='{KIT}' ORDER BY versao"


def command(args, *, stdin=None, check=True):
    return subprocess.run(args, input=stdin, text=True, capture_output=True, check=check)


def sql(statement, *, check=True):
    response = command(
        ["docker", "exec", "-i", CONTAINER, "psql", "-U", "postgres",
         "-v", "ON_ERROR_STOP=1", "-Atq"],
        stdin=statement, check=False,
    )
    if check and response.returncode != 0:
        raise RuntimeError(response.stderr.strip())
    return response


def scalar(statement):
    out = sql(statement).stdout.strip()
    return out.splitlines()[-1] if out else ""


result = {
    "ambiente": "PostgreSQL 16 descartavel, sem rede e com dados sinteticos",
    "migracao": str(MIGRATION.relative_to(ROOT)),
    "banco_canonico_alterado": False,
}

try:
    command(["docker", "run", "--rm", "-d", "--name", CONTAINER,
             "--network", "none", "-e", "POSTGRES_HOST_AUTH_METHOD=trust",
             "postgres:16-alpine"])
    wait_for_postgres(command, CONTAINER)
    sql(SETUP)
    sql(MIGRATION.read_text(encoding="utf-8"))

    casos = []

    def registrar(nome, obtido, esperado):
        ok = str(obtido).lower() == str(esperado).lower()
        casos.append({"caso": nome, "esperado": esperado, "obtido": str(obtido).lower(), "ok": ok})
        if not ok:
            raise RuntimeError(f"{nome}: esperado {esperado}, obtido {obtido}")

    # o trigger e AFTER INSERT: o kit inserido antes da migration nao tem versao.
    # Reinsere um kit depois da migracao para exercitar o caminho completo.
    sql(f"DELETE FROM public.kit_templates WHERE id='{KIT}'")
    sql(f"""
      INSERT INTO public.kit_templates (id, name, items_data, total_price) VALUES
       ('{KIT}', 'Kit Caneca',
        '[{{"id":"caneca","quantity":10,"unit_price":20}},{{"id":"lapis","quantity":50,"unit_price":2}}]'::jsonb,
        300)
    """)
    registrar("criar o kit gera a versao 1", scalar(V1), "1")

    sql(f"""
      UPDATE public.kit_templates
         SET items_data = '[{{"id":"caneca","quantity":12,"unit_price":20}},{{"id":"sacola","quantity":30,"unit_price":5}}]'::jsonb,
             total_price = 390
       WHERE id = '{KIT}'
    """)
    registrar("editar gera a versao 2", scalar(f"SELECT max(versao) FROM public.kit_template_versions WHERE kit_template_id='{KIT}'"), "2")
    registrar("a versao 1 continua com o preco antigo",
              scalar(f"SELECT total_price FROM public.kit_template_versions WHERE kit_template_id='{KIT}' AND versao=1"), "300")
    registrar("item que saiu e registrado como saiu",
              scalar(f"SELECT count(*) FROM public.kit_template_item_changes WHERE kit_template_id='{KIT}' AND mudanca='saiu' AND item_ref='lapis'"), "1")
    registrar("item que entrou e registrado como entrou",
              scalar(f"SELECT count(*) FROM public.kit_template_item_changes WHERE kit_template_id='{KIT}' AND mudanca='entrou' AND item_ref='sacola'"), "1")
    registrar("mudar quantidade vira registro de quantidade",
              scalar(f"SELECT count(*) FROM public.kit_template_item_changes WHERE kit_template_id='{KIT}' AND mudanca='quantidade' AND item_ref='caneca'"), "1")
    registrar("item que saiu NAO aparece como preco ou quantidade",
              scalar(f"SELECT count(*) FROM public.kit_template_item_changes WHERE kit_template_id='{KIT}' AND item_ref='lapis' AND mudanca <> 'saiu'"), "0")

    sql(f"UPDATE public.kit_templates SET items_data = '[{{\"id\":\"caneca\",\"quantity\":12,\"unit_price\":25}},{{\"id\":\"sacola\",\"quantity\":30,\"unit_price\":5}}]'::jsonb WHERE id='{KIT}'")
    registrar("mudar preco vira registro de preco",
              scalar(f"SELECT count(*) FROM public.kit_template_item_changes WHERE kit_template_id='{KIT}' AND mudanca='preco' AND item_ref='caneca' AND valor_anterior->>'unit_price'='20'"), "1")

    antes = scalar(f"SELECT max(versao) FROM public.kit_template_versions WHERE kit_template_id='{KIT}'")
    sql(f"UPDATE public.kit_templates SET color = '#000000' WHERE id='{KIT}'")
    registrar("mudar campo que nao e conteudo nao cria versao",
              scalar(f"SELECT max(versao) FROM public.kit_template_versions WHERE kit_template_id='{KIT}'"), antes)

    registrar("cliente autenticado le a trilha",
              scalar("SELECT has_table_privilege('authenticated','public.kit_template_versions','SELECT')"), "t")
    registrar("cliente autenticado nao escreve na trilha",
              scalar("SELECT has_table_privilege('authenticated','public.kit_template_versions','INSERT')"), "f")
    registrar("cliente autenticado nao mexe no trigger",
              scalar("SELECT has_function_privilege('authenticated','public.registrar_versao_do_kit()','EXECUTE')"), "f")

    result["casos"] = casos
    result["resultado"] = "APROVADO"

except Exception as erro:  # noqa: BLE001
    result["resultado"] = "REPROVADO"
    result["erro"] = str(erro)
    result["casos"] = locals().get("casos", [])
    raise
finally:
    subprocess.run(["docker", "rm", "-f", CONTAINER], capture_output=True, check=False)
    gravar_evidencia(EVIDENCE, result, root=ROOT,
                     origem=f"postgres descartavel em conteiner ({CONTAINER})")
    print(f"{len(result.get('casos', []))} casos: {result['resultado']}")
