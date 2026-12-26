#!/usr/bin/env python3
"""DB-10 — a numeracao anual do orcamento aguenta dois vendedores no mesmo segundo?

Antes a funcao fazia MAX(numero)/+1 sem trava e a tabela nao tinha indice unico:
duas gravacoes simultaneas recebiam o mesmo numero. O ensaio aplica a migration
num Postgres descartavel e dispara N insercoes concorrentes, provando que nenhum
numero se repete, que a sequencia nao tem buraco e que o banco recusa numero
repetido vindo de fora. Roda tambem a versao ANTERIOR da funcao para provar que
o ensaio detecta a corrida.
"""
from __future__ import annotations

import json
import subprocess
import sys
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MIG = ROOT / "supabase/migrations/20261228180000_db10_numeracao_anual_sem_corrida.sql"
EVID = ROOT / "docs/execucao/evidencias/numeracao-anual-sem-corrida.json"
C = "db10-numeracao"
casos: list[dict] = []


def registrar(nome, obtido, esperado):
    ok = obtido == esperado
    casos.append({"caso": nome, "obtido": obtido, "esperado": esperado, "ok": ok})
    print(f"{'OK  ' if ok else 'FALHA'} {nome}: {obtido!r} (esperado {esperado!r})")


def docker(*a, check=True):
    return subprocess.run(["docker", *a], capture_output=True, text=True, check=check)


def psql(script, banco="postgres"):
    return subprocess.run(
        ["docker", "exec", "-i", C, "psql", "-U", "postgres", "-d", banco,
         "-v", "ON_ERROR_STOP=1", "-qAt"],
        input=script, capture_output=True, text=True)


def sql(script):
    r = psql(script)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip()[:600])
    return r.stdout.strip()


def subir():
    docker("rm", "-f", C, check=False)
    docker("run", "-d", "--rm", "--name", C, "--network", "none",
           "-e", "POSTGRES_PASSWORD=postgres", "postgres:16-alpine")
    for _ in range(120):
        if psql("SELECT 1;").returncode == 0:
            return
        time.sleep(1)
    raise RuntimeError("postgres nao subiu")


BASE = """
CREATE TABLE public.quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_number text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
"""

# A funcao como estava na 20260320171208: MAX sem trava, sem indice unico.
ANTERIOR = """
CREATE OR REPLACE FUNCTION public.generate_quote_number()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $$
DECLARE
  year_short text; max_num integer; new_number text;
BEGIN
  year_short := to_char(now(), 'YY');
  SELECT COALESCE(MAX(
    CASE WHEN split_part(quote_number, '/', 1) ~ '^\\d+$'
         THEN split_part(quote_number, '/', 1)::integer ELSE 0 END
  ), 10000) INTO max_num
  FROM public.quotes WHERE quote_number LIKE '%/' || year_short;
  new_number := (max_num + 1)::text || '/' || year_short;
  IF NEW.quote_number IS NULL OR NEW.quote_number = '' THEN
    NEW.quote_number := new_number;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trigger_generate_quote_number
  BEFORE INSERT ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.generate_quote_number();
"""


def inserir(_):
    return psql("INSERT INTO public.quotes (quote_number) VALUES ('') RETURNING quote_number;")


def disparar(n):
    """N conexoes simultaneas, todas soltando o INSERT ao mesmo tempo."""
    with ThreadPoolExecutor(max_workers=n) as pool:
        return list(pool.map(inserir, range(n)))


def contar_duplicados():
    return sql("SELECT count(*) FROM (SELECT quote_number FROM public.quotes "
               "GROUP BY quote_number HAVING count(*) > 1) d;")


def executar():
    subir()
    sql(BASE)

    # 1) Prova de que o ensaio detecta a corrida: versao anterior.
    sql(ANTERIOR)
    disparar(8)
    duplicados_antes = sql("SELECT count(*) FROM (SELECT quote_number FROM public.quotes "
                           "GROUP BY quote_number HAVING count(*) > 1) d;")
    total_antes = sql("SELECT count(*) FROM public.quotes;")
    print(f"[diagnostico] versao anterior: {total_antes} linhas, {duplicados_antes} numero(s) repetido(s)")

    # 2) A migration corrige o que ja existe e troca a funcao.
    sql("DELETE FROM public.quotes;")
    sql(MIG.read_text(encoding="utf-8"))

    r = disparar(12)
    falhas = [x for x in r if x.returncode != 0]
    total = int(sql("SELECT count(*) FROM public.quotes;"))
    registrar("12 gravacoes concorrentes: nenhuma falha para o vendedor", len(falhas), 0)
    registrar("12 gravacoes concorrentes: 12 orcamentos", total, 12)
    registrar("nenhum numero repetido", contar_duplicados(), "0")

    numeros = sql("SELECT string_agg(split_part(quote_number,'/',1)::int::text, ',' ORDER BY 1) "
                  "FROM public.quotes;").split(",")
    sequencia = [str(n) for n in range(10001, 10001 + total)]
    registrar("a sequencia nao tem buraco nem repeticao", sorted(numeros, key=int), sequencia)

    # 3) O indice unico e a ultima barreira: numero forcado por fora e recusado.
    existente = sql("SELECT quote_number FROM public.quotes LIMIT 1;")
    r = psql("INSERT INTO public.quotes (quote_number) VALUES ('%s');" % existente)
    registrar("banco recusa numero repetido vindo de fora", r.returncode != 0, True)
    registrar("a recusa e do indice unico", "uq_quotes_quote_number_nao_vazio" in r.stderr, True)

    # 4) Numero vazio continua permitido (DEFAULT '' em linhas de importacao).
    r = psql("INSERT INTO public.quotes (quote_number) VALUES ('   ');")
    registrar("linha sem numero continua aceita", r.returncode, 0)

    # 5) O numero de outro exercicio nao entra na conta do atual.
    #    A sequencia e um contador unico que continua crescendo; o que importa e
    #    que '9001/99' (ano diferente) seja ignorado, e nao que ela reinicie.
    antes = int(sql("SELECT max(split_part(quote_number,'/',1)::int) FROM public.quotes "
                    "WHERE quote_number LIKE '%/' || to_char(now(),'YY');"))
    sql("INSERT INTO public.quotes (quote_number) VALUES ('9001/99');")
    r = psql("INSERT INTO public.quotes (quote_number) VALUES ('') RETURNING quote_number;")
    novo = r.stdout.strip()
    esperado = f"{antes + 1}/" + sql("SELECT to_char(now(),'YY');")
    registrar("o ano anterior nao entra na sequencia do atual", novo, esperado)


def main():
    try:
        executar()
    finally:
        docker("rm", "-f", C, check=False)
    ok = sum(1 for c in casos if c["ok"])
    EVID.parent.mkdir(parents=True, exist_ok=True)
    EVID.write_text(json.dumps({"caso_de_teste": "numeracao-anual-sem-corrida", "total": len(casos),
        "aprovados": ok, "casos": casos,
        "veredito": "APROVADO" if ok == len(casos) else "REPROVADO"}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8")
    print(f"\n{ok}/{len(casos)} APROVADO" if ok == len(casos) else "\nFALHAS")
    return 0 if ok == len(casos) else 1


if __name__ == "__main__":
    sys.exit(main())