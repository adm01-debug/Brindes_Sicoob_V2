#!/usr/bin/env python3
"""Prova DB-10 contra PostgreSQL real: dois INSERTs simultaneos nao repetem numero.

Reproduz o defeito (MAX()+1 sem trava gera duplicata) e prova a correcao
(contador atomico por ano + indice unico). Sem rede: `--network none`.
"""
from pathlib import Path
import subprocess
import sys
import time
import uuid

IMAGE = "public.ecr.aws/supabase/postgres:17.6.1.063"
ROOT = Path(__file__).resolve().parents[2]
MIGRATION = ROOT / "supabase/migrations/20261223120000_db10_numeracao_orcamento_atomica.sql"
CONTAINER = "sicoob-db10-" + uuid.uuid4().hex[:10]


def command(args, *, stdin=None, check=True):
    return subprocess.run(args, input=stdin, text=True, capture_output=True, check=check)


def sql(value, check=True):
    result = command(
        ["docker", "exec", "-i", CONTAINER, "psql", "-U", "supabase_admin",
         "-d", "postgres", "-X", "-qAt", "-v", "ON_ERROR_STOP=1"],
        stdin=value, check=False,
    )
    if check and result.returncode:
        raise RuntimeError(result.stderr or result.stdout)
    return result


def scalar(query):
    return sql(query).stdout.strip()


# Esquema minimo, igual ao que a trigger encontra em producao.
BASE = """
CREATE TABLE public.quote_number_counters (
  year integer PRIMARY KEY,
  last_number integer NOT NULL DEFAULT 10000
);
CREATE TABLE public.quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_number text NOT NULL DEFAULT ''
);
"""


def defeito_antigo():
    """A funcao de 20260320171208: MAX()+1 sem nenhuma trava."""
    return """
CREATE OR REPLACE FUNCTION public.generate_quote_number()
RETURNS trigger LANGUAGE plpgsql AS $f$
DECLARE year_short text; max_num integer; new_number text;
BEGIN
  year_short := to_char(now(), 'YY');
  SELECT COALESCE(MAX(
    CASE WHEN split_part(quote_number, '/', 1) ~ '^[0-9]+$'
         THEN split_part(quote_number, '/', 1)::integer ELSE 0 END), 10000)
  INTO max_num FROM public.quotes WHERE quote_number LIKE '%/' || year_short;
  new_number := (max_num + 1)::text || '/' || year_short;
  IF NEW.quote_number IS NULL OR NEW.quote_number = '' THEN
    NEW.quote_number := new_number;
  END IF;
  RETURN NEW;
END;
$f$;
CREATE TRIGGER trigger_generate_quote_number
  BEFORE INSERT ON public.quotes FOR EACH ROW
  EXECUTE FUNCTION public.generate_quote_number();
"""


def inserir_concorrente(quantidade):
    """Abre N sessoes psql que fazem BEGIN; INSERT; pg_sleep; COMMIT.

    O sleep dentro da transacao e o que expoe a corrida: com MAX()+1 as duas
    sessoes leem o mesmo estado antes de qualquer COMMIT. As sessoes sao
    iniciadas em paralelo de proposito.
    """
    procs = []
    for index in range(quantidade):
        script = (
            "BEGIN;\n"
            "INSERT INTO public.quotes (quote_number) VALUES ('') RETURNING id;\n"
            "SELECT pg_sleep(1.5);\n"
            "COMMIT;\n"
        )
        procs.append(subprocess.Popen(
            ["docker", "exec", "-i", CONTAINER, "psql", "-U", "supabase_admin",
             "-d", "postgres", "-X", "-qAt", "-v", "ON_ERROR_STOP=1"],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE,
            stderr=subprocess.PIPE, text=True,
        ))
        # O script vai pelo stdin; fechamos apenas a copia nossa, sem deixar
        # o `communicate` final tentar reescrever num arquivo ja fechado.
        procs[-1].stdin.write(script)
        procs[-1].stdin.close()
        procs[-1].stdin = None
    falhas = []
    for proc in procs:
        out, err = proc.communicate()
        del out
        if proc.returncode:
            falhas.append(err.strip().splitlines()[-1] if err.strip() else "erro")
    return falhas


checks = {}
try:
    started = command([
        "docker", "run", "--rm", "-d", "--name", CONTAINER, "--network", "none",
        "-e", "POSTGRES_HOST_AUTH_METHOD=trust", IMAGE, "postgres",
        "-D", "/var/lib/postgresql/data",
    ], check=False)
    if started.returncode:
        raise RuntimeError(started.stderr or started.stdout)

    for _ in range(180):
        logs = command(["docker", "logs", CONTAINER], check=False)
        if "PostgreSQL init process complete" in f"{logs.stdout}{logs.stderr}":
            break
        time.sleep(1)
    else:
        raise RuntimeError("initdb nao concluiu")

    for _ in range(120):
        if sql("SELECT 1;", check=False).returncode == 0:
            break
        time.sleep(1)
    else:
        raise RuntimeError("postgres nao ficou pronto")

    sql(BASE)

    # 1) Prova que a corrida e real no codigo antigo.
    sql(defeito_antigo())
    inserir_concorrente(4)
    repetidos = scalar(
        "SELECT count(*) FROM (SELECT quote_number FROM public.quotes "
        "GROUP BY quote_number HAVING count(*) > 1) d;"
    )
    checks["defeito_antigo_duplica"] = int(repetidos) > 0

    # Recomeca limpo para a correcao.
    sql("DROP TABLE public.quotes; DROP TABLE public.quote_number_counters;")
    sql(BASE)

    # 2) Aplica a migration de verdade.
    sql(MIGRATION.read_text(encoding="utf-8"))
    inserir_concorrente(4)
    total = int(scalar("SELECT count(*) FROM public.quotes;"))
    distintos = int(scalar("SELECT count(DISTINCT quote_number) FROM public.quotes;"))
    checks["correcao_sem_duplicata"] = total == 4 and distintos == 4
    checks["numeros_sequenciais"] = scalar(
        "SELECT string_agg(quote_number, ',' ORDER BY split_part(quote_number,'/',1)::int) "
        "FROM public.quotes;"
    ).startswith("10001/")

    # 3) So existe um trigger (o duplo queimava numero).
    checks["trigger_unico"] = int(scalar(
        "SELECT count(*) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid "
        "WHERE c.relname = 'quotes' AND NOT t.tgisinternal;"
    )) == 1

    # 4) O indice unico barra numero repetido mesmo ignorando a trigger.
    sql("INSERT INTO public.quotes (quote_number) VALUES ('99999/99');", check=False)
    duplicado = sql(
        "INSERT INTO public.quotes (quote_number) VALUES ('99999/99');", check=False)
    checks["indice_unico_barra_duplicata"] = duplicado.returncode != 0

    # 5) Reaplicar a migration nao quebra (idempotencia das DROPs/IF NOT EXISTS).
    sql(MIGRATION.read_text(encoding="utf-8"))
    checks["reaplicavel"] = True
finally:
    command(["docker", "rm", "-f", CONTAINER], check=False)

for nome, ok in checks.items():
    print(f"{'ok  ' if ok else 'FALHOU'} {nome}")
sys.exit(0 if all(checks.values()) else 1)
