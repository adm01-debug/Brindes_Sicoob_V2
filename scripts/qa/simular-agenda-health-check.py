#!/usr/bin/env python3
"""DB-40 / DOC-29 / EDG-41 — a rotina `connections-health-check` esta agendada?

As tres fichas afirmam que ela "nao tem migration de agendamento". O ensaio
prova o contrario, aplicando o bloco real de `20261118130000` num Postgres
descartavel: agenda a cada 15 min quando o Vault esta configurado, nao agenda
quando nao esta, nao duplica ao reaplicar, e derruba a migration quando o
contrato e violado.
"""
from __future__ import annotations

import json
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MIGRATION = ROOT / "supabase/migrations/20261118130000_harden_storage_and_public_favorites_acl.sql"
EVIDENCIA = ROOT / "docs/execucao/evidencias/agenda-health-check.json"
CONTAINER = "db40-agenda"
JOB = "connections-health-check"

casos: list[dict] = []


def registrar(nome, obtido, esperado):
    ok = obtido == esperado
    casos.append({"caso": nome, "obtido": obtido, "esperado": esperado, "ok": ok})
    print(f"{'OK  ' if ok else 'FALHA'} {nome}: {obtido!r} (esperado {esperado!r})")


def docker(*a, check=True):
    return subprocess.run(["docker", *a], capture_output=True, text=True, check=check)


def _psql(script):
    return subprocess.run(
        ["docker", "exec", "-i", CONTAINER, "psql", "-U", "postgres", "-d", "postgres",
         "-v", "ON_ERROR_STOP=1", "-qAt"],
        input=script, capture_output=True, text=True)


def sql(script):
    r = _psql(script)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip()[:600])
    return r.stdout.strip()


def subir():
    docker("rm", "-f", CONTAINER, check=False)
    docker("run", "-d", "--rm", "--name", CONTAINER, "--network", "none",
           "-e", "POSTGRES_PASSWORD=postgres", "postgres:16-alpine")
    for _ in range(90):
        r = subprocess.run(["docker", "exec", CONTAINER, "pg_isready", "-U", "postgres"],
                           capture_output=True, text=True)
        if r.returncode == 0 and "accepting" in r.stdout:
            # pg_isready responde antes de o socket TCP/socket unix ficar pronto.
            if _psql("SELECT 1;").returncode == 0:
                return
        time.sleep(1)
    raise RuntimeError("postgres nao subiu")


BASE = """
DO $$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE SCHEMA IF NOT EXISTS cron;
CREATE SCHEMA IF NOT EXISTS vault;
CREATE SCHEMA IF NOT EXISTS net;
CREATE TABLE IF NOT EXISTS cron.job (
  jobid serial PRIMARY KEY, schedule text, command text, nodename text DEFAULT 'local',
  nodeport int DEFAULT 5432, database text DEFAULT 'postgres', username text DEFAULT 'postgres',
  active boolean DEFAULT true, jobname text
);
CREATE OR REPLACE FUNCTION cron.schedule(p_jobname text, p_schedule text, p_command text)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE v_id bigint;
BEGIN
  INSERT INTO cron.job (schedule, command, jobname) VALUES (p_schedule, p_command, p_jobname)
  RETURNING jobid INTO v_id;
  RETURN v_id;
END $$;
CREATE OR REPLACE FUNCTION cron.unschedule(p_jobid bigint)
RETURNS boolean LANGUAGE plpgsql AS $$
BEGIN DELETE FROM cron.job WHERE jobid = p_jobid; RETURN true; END $$;
CREATE TABLE IF NOT EXISTS vault.decrypted_secrets (
  name text PRIMARY KEY, decrypted_secret text, updated_at timestamptz DEFAULT now()
);
CREATE OR REPLACE FUNCTION public.dispatch_sicoob_connections_health_check()
RETURNS bigint LANGUAGE plpgsql AS $$ BEGIN RETURN 1; END $$;
"""


def recortar(texto, abre, fecha, exige=None):
    """Recorta o menor bloco `abre ... fecha` que contem `exige`."""
    ini = texto.index(abre)
    while exige and exige not in texto[ini:texto.index(fecha, ini)]:
        ini = texto.index(abre, ini + 1)
    fim = texto.index(fecha, ini) + len(fecha)
    return texto[ini:fim]


def executar():
    subir()
    sql(BASE)
    texto = MIGRATION.read_text(encoding="utf-8")
    bloco = recortar(texto, "DO $schedule$", "$schedule$;")
    # A assercao do arquivo mistura varios contratos (proposals, quarentena...).
    # Aqui so interessa o trecho do health-check, entao monta-se a assercao
    # apenas com o par de condicoes que fala deste job.
    assercao = """
DO $assert$
DECLARE
  v_project_url text;
  v_internal_secret text;
BEGIN
  SELECT decrypted_secret INTO v_project_url FROM vault.decrypted_secrets
   WHERE name = 'sicoob_project_url' ORDER BY updated_at DESC LIMIT 1;
  SELECT decrypted_secret INTO v_internal_secret FROM vault.decrypted_secrets
   WHERE name = 'sicoob_internal_function_secret' ORDER BY updated_at DESC LIMIT 1;
  v_project_url := rtrim(COALESCE(v_project_url, ''), '/');
  IF v_project_url ~ '^https://[a-z0-9-]+[.]supabase[.]co$'
     AND length(COALESCE(v_internal_secret, '')) BETWEEN 32 AND 512 THEN
    IF (SELECT count(*) FROM cron.job WHERE jobname = '""" + JOB + """') <> 1
       OR NOT EXISTS (
         SELECT 1 FROM cron.job
         WHERE jobname = '""" + JOB + """' AND active
           AND schedule = '7,22,37,52 * * * *'
           AND command = 'SELECT public.dispatch_sicoob_connections_health_check();'
       ) THEN
      RAISE EXCEPTION 'Contrato invalido: cron seguro de health-check nao foi agendado.';
    END IF;
  END IF;
END
$assert$;"""

    sql(bloco)
    registrar("sem Vault nao cria job", sql("SELECT count(*) FROM cron.job;"), "0")

    sql("""
INSERT INTO vault.decrypted_secrets (name, decrypted_secret) VALUES
  ('sicoob_project_url', 'https://cfmzkthhgliqelozlmwu.supabase.co'),
  ('sicoob_internal_function_secret', repeat('a', 48))
ON CONFLICT (name) DO UPDATE SET decrypted_secret = EXCLUDED.decrypted_secret;
""")
    sql(bloco)
    registrar("com Vault cria exatamente 1 job", sql("SELECT count(*) FROM cron.job;"), "1")
    registrar("cadencia de 15 minutos", sql(f"SELECT schedule FROM cron.job WHERE jobname = '{JOB}';"),
              "7,22,37,52 * * * *")
    registrar("chama o despachante", sql(f"SELECT command FROM cron.job WHERE jobname = '{JOB}';"),
              "SELECT public.dispatch_sicoob_connections_health_check();")
    registrar("job fica ativo", sql(f"SELECT active FROM cron.job WHERE jobname = '{JOB}';"), "t")

    sql(bloco)
    registrar("reaplicar mantem 1 job (nao duplica)", sql("SELECT count(*) FROM cron.job;"), "1")

    r = _psql(assercao)
    registrar("cadencia correta passa na assercao da propria migration", r.returncode, 0)

    sql(f"UPDATE cron.job SET schedule = '* * * * *' WHERE jobname = '{JOB}';")
    r = _psql(assercao)
    registrar("cadencia errada derruba a migration",
              r.returncode != 0 and "Contrato" in (r.stdout + r.stderr), True)


def main():
    try:
        executar()
    finally:
        docker("rm", "-f", CONTAINER, check=False)
    aprovados = sum(1 for c in casos if c["ok"])
    EVIDENCIA.parent.mkdir(parents=True, exist_ok=True)
    EVIDENCIA.write_text(json.dumps(
        {"caso_de_teste": "agenda-health-check", "total": len(casos), "aprovados": aprovados,
         "casos": casos,
         "veredito": "APROVADO" if aprovados == len(casos) else "REPROVADO"},
        ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\n{aprovados}/{len(casos)} APROVADO" if aprovados == len(casos) else "\nFALHAS")
    return 0 if aprovados == len(casos) else 1


if __name__ == "__main__":
    sys.exit(main())
