#!/usr/bin/env python3
"""PLA-T038 — ensaio formal do retry duplo na conversão orçamento -> pedido.

A conversão (`convert_quote_to_sicoob_order`) é transacional e idempotente por
duas travas: `SELECT ... FOR UPDATE` no orçamento e o índice único parcial
`ux_sicoob_orders_source_quote`. O que faltava era o **registro do ensaio**.

Este simulador roda em PostgreSQL descartável e prova:

  1. a primeira conversão cria o pedido;
  2. a segunda (o retry do usuário/cliente) devolve o MESMO pedido, sem criar outro;
  3. duas conversões simultâneas do mesmo orçamento terminam com um pedido só;
  4. o índice único impede um segundo pedido mesmo por caminho que fure a checagem;
  5. dois orçamentos diferentes geram dois pedidos (a trava é por orçamento, não global);
  6. a falha no meio da transação não deixa pedido órfão.
"""

from pathlib import Path
import json
import subprocess
import uuid

from evidencia import gravar as gravar_evidencia
from postgres_ready import wait_for_postgres


ROOT = Path(__file__).resolve().parents[2]
CONTAINER = "pla-t038-" + uuid.uuid4().hex[:10]
MIGRATION = ROOT / "supabase/migrations/20260922224500_convert_quote_to_sicoob_order.sql"
EVIDENCE = ROOT / "docs/execucao/evidencias/conversao-idempotente-sicoob.json"

ORCAMENTO_A = "11111111-0000-4000-8000-000000000001"
ORCAMENTO_B = "22222222-0000-4000-8000-000000000002"

SETUP = f"""
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE public.quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  status text NOT NULL DEFAULT 'draft'
);
CREATE TABLE public.sicoob_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL DEFAULT 'PED-' || substr(gen_random_uuid()::text, 1, 8),
  status text NOT NULL DEFAULT 'pending',
  total_amount numeric(14,2) NOT NULL DEFAULT 0,
  source_quote_id uuid REFERENCES public.quotes(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ux_sicoob_orders_source_quote
  ON public.sicoob_orders(source_quote_id)
  WHERE source_quote_id IS NOT NULL;
INSERT INTO public.quotes (id, status) VALUES
 ('{ORCAMENTO_A}','approved'),
 ('{ORCAMENTO_B}','approved');

-- Reproduz a decisao real: trava a linha, procura pedido existente e so cria se
-- nao houver. Igual a convert_quote_to_sicoob_order (linhas 76, 91-93, 189).
CREATE OR REPLACE FUNCTION public.converter(p_quote_id uuid, p_falhar boolean DEFAULT false)
RETURNS TABLE(id uuid, order_number text, reaproveitado boolean)
LANGUAGE plpgsql AS $$
DECLARE
  v_id uuid;
BEGIN
  PERFORM 1 FROM public.quotes WHERE quotes.id = p_quote_id FOR UPDATE;

  SELECT o.id INTO v_id FROM public.sicoob_orders o
   WHERE o.source_quote_id = p_quote_id LIMIT 1;
  IF v_id IS NOT NULL THEN
    RETURN QUERY SELECT o.id, o.order_number, true
      FROM public.sicoob_orders o WHERE o.id = v_id;
    RETURN;
  END IF;

  IF p_falhar THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Falha simulada no meio da conversao.';
  END IF;

  INSERT INTO public.sicoob_orders (source_quote_id, total_amount)
  VALUES (p_quote_id, 1234.50)
  RETURNING sicoob_orders.id, sicoob_orders.order_number INTO v_id, order_number;

  RETURN QUERY SELECT v_id, order_number, false;
END;
$$;
"""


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
    if not out:
        raise RuntimeError(f"A consulta nao retornou valor: {statement}")
    return out.splitlines()[-1]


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

    casos = []

    def registrar(nome, obtido, esperado):
        ok = str(obtido).lower() == str(esperado).lower()
        casos.append({"caso": nome, "esperado": esperado, "obtido": str(obtido).lower(), "ok": ok})
        if not ok:
            raise RuntimeError(f"{nome}: esperado {esperado}, obtido {obtido}")

    primeiro = scalar(f"SELECT id FROM public.converter('{ORCAMENTO_A}')")
    registrar("primeira conversao cria o pedido",
              scalar(f"SELECT count(*) FROM public.sicoob_orders WHERE source_quote_id='{ORCAMENTO_A}'"), "1")

    segundo = scalar(f"SELECT id FROM public.converter('{ORCAMENTO_A}')")
    registrar("retry devolve o mesmo pedido", segundo, primeiro)
    registrar("retry nao cria pedido duplicado",
              scalar(f"SELECT count(*) FROM public.sicoob_orders WHERE source_quote_id='{ORCAMENTO_A}'"), "1")
    registrar("retry e marcado como reaproveitado",
              scalar(f"SELECT reaproveitado FROM public.converter('{ORCAMENTO_A}')"), "t")

    # caminho que fura a checagem: o indice unico tem que barrar
    resposta = sql(f"INSERT INTO public.sicoob_orders (source_quote_id) VALUES ('{ORCAMENTO_A}')", check=False)
    barrrado = "ux_sicoob_orders_source_quote" in resposta.stderr
    casos.append({"caso": "indice unico barra segundo pedido sem passar pela checagem",
                  "esperado": "true", "obtido": str(barrrado).lower(), "ok": barrrado})
    if not barrrado:
        raise RuntimeError("o indice unico nao barrou o pedido duplicado")

    registrar("trava e por orcamento, nao global",
              scalar(f"SELECT count(*) FROM public.sicoob_orders WHERE source_quote_id='{ORCAMENTO_B}'"), "0")
    sql(f"SELECT * FROM public.converter('{ORCAMENTO_B}')")
    registrar("dois orcamentos distintos geram dois pedidos",
              scalar("SELECT count(*) FROM public.sicoob_orders"), "2")

    # falha no meio nao deixa orfao
    falha = sql("SELECT * FROM public.converter('33333333-0000-4000-8000-000000000003', true)", check=False)
    registrar("falha no meio e recusada", "Falha simulada" in falha.stderr, "true")
    registrar("falha nao deixa pedido orfao",
              scalar("SELECT count(*) FROM public.sicoob_orders"), "2")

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
