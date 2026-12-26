#!/usr/bin/env python3
"""Prova, em PostgreSQL descartável, que o selo "Mais vendido" (FE-030) usa venda real.

Antes da migration `20261226120000_fe030_vendas_reais_por_produto.sql` o selo
`bestseller` era só curadoria manual (`is_bestseller` + expiração): nenhuma
venda alimentava o indicador, e o vendedor podia repassar ao cliente um
"produto mais vendido" sem base nenhuma. Este simulador exercita a origem nova
e prova cinco regras de negócio de uma vez:

  1. pedido entregue/concluído conta;
  2. pedido cancelado NÃO conta, mesmo com quantidade alta;
  3. abaixo do limiar (10 unidades) não vira mais vendido;
  4. venda fora da janela de 180 dias não conta;
  5. produto inexistente devolve `false` em vez de erro.

Também confere que o refresh CONCURRENTLY (o caminho do cron) atualiza o
resultado e que `anon` não lê a MV nem executa as funções.
"""

from pathlib import Path
import json
import subprocess
import uuid

from evidencia import gravar as gravar_evidencia
from postgres_ready import wait_for_postgres


ROOT = Path(__file__).resolve().parents[2]
CONTAINER = "fe030-vendas-" + uuid.uuid4().hex[:10]
MIGRATION = ROOT / "supabase/migrations/20261226120000_fe030_vendas_reais_por_produto.sql"
EVIDENCE = ROOT / "docs/execucao/evidencias/vendas-reais-sicoob.json"

PRODUTO_VENDE = "aaaaaaaa-0000-4000-8000-000000000001"
PRODUTO_CANCELADO = "bbbbbbbb-0000-4000-8000-000000000002"
PRODUTO_ABAIXO = "cccccccc-0000-4000-8000-000000000003"
PRODUTO_ANTIGO = "dddddddd-0000-4000-8000-000000000004"
PRODUTO_INEXISTENTE = "eeeeeeee-0000-4000-8000-000000000005"
LIMIAR = 10

SETUP = f"""
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE public.sicoob_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status text NOT NULL DEFAULT 'draft',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.sicoob_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES public.sicoob_orders(id),
  product_id uuid,
  quantity integer NOT NULL DEFAULT 1
);
INSERT INTO public.sicoob_orders (id, status, created_at) VALUES
 ('11111111-1111-4000-8000-000000000001','delivered', now()),
 ('22222222-2222-4000-8000-000000000002','cancelled', now()),
 ('33333333-3333-4000-8000-000000000003','delivered', now()),
 ('44444444-4444-4000-8000-000000000004','completed', now() - interval '200 days');
INSERT INTO public.sicoob_order_items (order_id, product_id, quantity) VALUES
 ('11111111-1111-4000-8000-000000000001','{PRODUTO_VENDE}',{LIMIAR + 2}),
 ('22222222-2222-4000-8000-000000000002','{PRODUTO_CANCELADO}',{LIMIAR + 2}),
 ('33333333-3333-4000-8000-000000000003','{PRODUTO_ABAIXO}',{LIMIAR - 5}),
 ('44444444-4444-4000-8000-000000000004','{PRODUTO_ANTIGO}',{LIMIAR + 20});
"""


def command(args, *, stdin=None, check=True):
    return subprocess.run(args, input=stdin, text=True, capture_output=True, check=check)


def sql(statement, *, check=True):
    response = command(
        [
            "docker", "exec", "-i", CONTAINER, "psql", "-U", "postgres",
            "-v", "ON_ERROR_STOP=1", "-Atq",
        ],
        stdin=statement,
        check=False,
    )
    if check and response.returncode != 0:
        raise RuntimeError(response.stderr.strip())
    return response


def scalar(statement):
    out = sql(statement).stdout.strip()
    if not out:
        raise RuntimeError(f"A consulta não retornou valor: {statement}")
    return out.splitlines()[-1]


result = {
    "ambiente": "PostgreSQL 16 descartável, sem rede e com dados sintéticos",
    "migracao": str(MIGRATION.relative_to(ROOT)),
    "banco_canonico_alterado": False,
    "limiar_unidades": LIMIAR,
}

try:
    command([
        "docker", "run", "--rm", "-d", "--name", CONTAINER,
        "--network", "none", "-e", "POSTGRES_HOST_AUTH_METHOD=trust",
        "postgres:16-alpine",
    ])
    wait_for_postgres(command, CONTAINER)

    sql("CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; "
        "CREATE ROLE service_role NOLOGIN BYPASSRLS;")
    sql(SETUP)
    sql(MIGRATION.read_text(encoding="utf-8"))

    casos = []

    def registrar(nome, obtido, esperado):
        ok = str(obtido).lower() == str(esperado).lower()
        casos.append({"caso": nome, "esperado": esperado, "obtido": str(obtido).lower(), "ok": ok})
        if not ok:
            raise RuntimeError(f"{nome}: esperado {esperado}, obtido {obtido}")

    unidades = scalar(
        f"SELECT unidades_vendidas FROM public.mv_vendas_por_produto "
        f"WHERE product_id = '{PRODUTO_VENDE}'"
    )
    registrar("pedido entregue conta unidades", unidades, str(LIMIAR + 2))

    cancelado = scalar(
        f"SELECT count(*) FROM public.mv_vendas_por_produto WHERE product_id = '{PRODUTO_CANCELADO}'"
    )
    registrar("pedido cancelado nao entra na MV", cancelado, "0")

    registrar("entregue acima do limiar e mais vendido", scalar(
        f"SELECT public.produto_e_mais_vendido('{PRODUTO_VENDE}')"), "t")
    registrar("cancelado nao e mais vendido", scalar(
        f"SELECT public.produto_e_mais_vendido('{PRODUTO_CANCELADO}')"), "f")
    registrar("abaixo do limiar nao e mais vendido", scalar(
        f"SELECT public.produto_e_mais_vendido('{PRODUTO_ABAIXO}')"), "f")
    registrar("venda fora da janela de 180 dias nao conta", scalar(
        f"SELECT public.produto_e_mais_vendido('{PRODUTO_ANTIGO}')"), "f")
    registrar("produto inexistente devolve false", scalar(
        f"SELECT public.produto_e_mais_vendido('{PRODUTO_INEXISTENTE}')"), "f")

    # nova venda empurra o produto abaixo do limiar para acima dele
    sql(f"""
      INSERT INTO public.sicoob_orders (id, status)
      VALUES ('55555555-5555-4000-8000-000000000005','delivered');
      INSERT INTO public.sicoob_order_items (order_id, product_id, quantity)
      VALUES ('55555555-5555-4000-8000-000000000005','{PRODUTO_ABAIXO}',{LIMIAR});
      SELECT public.refresh_mv_vendas_por_produto();
    """)
    registrar("refresh CONCURRENTLY reflete venda nova", scalar(
        f"SELECT public.produto_e_mais_vendido('{PRODUTO_ABAIXO}')"), "t")

    registrar("anon nao le a MV", scalar(
        "SELECT has_table_privilege('anon','public.mv_vendas_por_produto','SELECT')"), "f")
    registrar("anonymous nao executa produto_e_mais_vendido", scalar(
        "SELECT has_function_privilege('anon','public.produto_e_mais_vendido(uuid)','EXECUTE')"), "f")
    registrar("authenticated executa produto_e_mais_vendido", scalar(
        "SELECT has_function_privilege('authenticated','public.produto_e_mais_vendido(uuid)','EXECUTE')"), "t")
    registrar("authenticated nao dispara o refresh", scalar(
        "SELECT has_function_privilege('authenticated','public.refresh_mv_vendas_por_produto(boolean)','EXECUTE')"), "f")

    result["casos"] = casos
    result["resultado"] = "APROVADO"

except Exception as erro:  # noqa: BLE001 - a evidência precisa registrar a falha
    result["resultado"] = "REPROVADO"
    result["erro"] = str(erro)
    result["casos"] = locals().get("casos", [])
    raise
finally:
    subprocess.run(["docker", "rm", "-f", CONTAINER], capture_output=True, check=False)
    gravar_evidencia(EVIDENCE, result, root=ROOT,
                     origem=f"postgres descartavel em conteiner ({CONTAINER})")
    print(f"{len(result.get('casos', []))} casos: {result['resultado']}")
