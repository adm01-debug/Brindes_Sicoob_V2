#!/usr/bin/env python3
"""EDG-17: prova que `requeue_inbound_webhook_event` devolve o evento à fila.

Sobe um Postgres descartável, monta o mínimo de `inbound_webhook_events` (as
colunas que a função toca) e aplica a migration de verdade.
"""
from __future__ import annotations

import pathlib
import subprocess
import sys
import time

RAIZ = pathlib.Path(__file__).resolve().parents[2]
MIGRATION = RAIZ / "supabase/migrations/20270101090000_edg17_reprocessar_evento_de_entrada.sql"
NOME = "edg17-requeue"

PREPARO = """
CREATE SCHEMA IF NOT EXISTS auth;
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
GRANT USAGE ON SCHEMA public, auth TO service_role;
CREATE TYPE public.app_role AS ENUM ('admin', 'gestor', 'vendedor');
CREATE TABLE public.user_roles (user_id uuid, role public.app_role);
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;
CREATE OR REPLACE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT 'anon'::text $$;
CREATE TABLE public.inbound_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint_id uuid,
  event_type text,
  processed boolean DEFAULT false,
  handler text,
  handler_status text,
  handler_attempts integer NOT NULL DEFAULT 0,
  handler_next_attempt_at timestamptz NOT NULL DEFAULT now(),
  handler_leased_until timestamptz,
  handler_error text,
  handler_processed_at timestamptz
);
"""

SEED = """
INSERT INTO public.inbound_webhook_events (id, handler_status, handler_attempts, handler_error)
VALUES ('11111111-1111-1111-1111-111111111111', 'skipped', 5, 'anterior');
"""

CHECAGEM = """
SELECT handler_status || '|' || handler_attempts || '|' ||
       (handler_next_attempt_at <= now())::text || '|' ||
       COALESCE(handler_error, '-')
  FROM public.inbound_webhook_events WHERE id = '11111111-1111-1111-1111-111111111111';
"""


def rodar(sql: str) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["docker", "exec", "-i", NOME, "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-qAt"],
        input=sql, text=True, capture_output=True,
    )


def main() -> int:
    subprocess.run(["docker", "rm", "-f", NOME], capture_output=True)
    subprocess.run([
        "docker", "run", "-d", "--rm", "--name", NOME, "--network", "none",
        "-e", "POSTGRES_PASSWORD=postgres", "postgres:16-alpine",
    ], check=True, capture_output=True)

    for _ in range(60):
        if rodar("SELECT 1;").returncode == 0:
            break
        time.sleep(1)
    else:
        print("FALHA: Postgres não subiu"); return 1

    for bloco in (PREPARO, SEED):
        r = rodar(bloco)
        if r.returncode != 0:
            print("FALHA ao preparar:", r.stderr[:400]); return 1

    r = rodar(MIGRATION.read_text(encoding="utf-8"))
    if r.returncode != 0:
        print("FALHA ao aplicar a migration:", r.stderr[:800]); return 1

    resultados: list[tuple[str, bool, str]] = []
    inicial = rodar(CHECAGEM).stdout.strip()
    resultados.append(("estado inicial é skipped com 5 tentativas",
                       inicial.startswith("skipped|5|"), inicial))

    # anon não reenfileira
    r = rodar("SELECT public.requeue_inbound_webhook_event('11111111-1111-1111-1111-111111111111');")
    resultados.append(("anon é recusado", r.returncode != 0 and (r.stderr + r.stdout).count("42501") > 0 or "Sem permissão" in r.stderr,
                       (r.stderr or "").splitlines()[:1]))

    # service_role reenfileira
    r = rodar("SET SESSION AUTHORIZATION service_role; SELECT public.requeue_inbound_webhook_event('11111111-1111-1111-1111-111111111111', 'endpoint corrigido'); RESET SESSION AUTHORIZATION;")
    resultados.append(("service_role recebe 'pending'", r.returncode == 0 and "pending" in r.stdout, r.stdout))

    depois = rodar(CHECAGEM).stdout.strip()
    resultados.append(("volta a pendente com contador zerado e já elegível",
                       depois.startswith("pending|0|true|"), depois))
    resultados.append(("guarda o motivo do reenvio",
                       "endpoint corrigido" in depois, depois))

    # idempotente: já pendente continua pendente
    r = rodar("SET SESSION AUTHORIZATION service_role; SELECT public.requeue_inbound_webhook_event('11111111-1111-1111-1111-111111111111'); RESET SESSION AUTHORIZATION;")
    resultados.append(("reenfileirar o que já está pendente não falha",
                       r.returncode == 0 and "pending" in r.stdout, r.stdout))

    # admin reenfileira
    rodar("INSERT INTO public.user_roles VALUES ('22222222-2222-2222-2222-222222222222', 'admin');")
    r = rodar("""CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
                 $$ SELECT '22222222-2222-2222-2222-222222222222'::uuid $$;""")
    r = rodar("SELECT public.requeue_inbound_webhook_event('11111111-1111-1111-1111-111111111111');")
    resultados.append(("admin é aceito", r.returncode == 0 and "pending" in r.stdout, r.stdout))

    # evento inexistente
    r = rodar("SET SESSION AUTHORIZATION service_role; SELECT public.requeue_inbound_webhook_event(gen_random_uuid()); RESET SESSION AUTHORIZATION;")
    resultados.append(("evento inexistente é recusado", r.returncode != 0 and "P0002" in r.stderr or "não encontrado" in r.stderr, r.stderr[:120]))

    ok = sum(1 for _, passou, _ in resultados if passou)
    for titulo, passou, saida in resultados:
        print(("OK   " if passou else "FALHA") + f" — {titulo}  [{str(saida).strip()[:90]}]")
    print(f"\n{ok}/{len(resultados)} {'APROVADO' if ok == len(resultados) else 'REPROVADO'}")
    subprocess.run(["docker", "rm", "-f", NOME], capture_output=True)
    return 0 if ok == len(resultados) else 1


if __name__ == "__main__":
    sys.exit(main())
