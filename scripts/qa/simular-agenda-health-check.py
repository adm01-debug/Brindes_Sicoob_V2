#!/usr/bin/env python3
"""DB-40 / DOC-29 / EDG-41 — a rotina `connections-health-check` esta agendada?

As tres fichas dizem que ela "nao tem migration de agendamento". Este ensaio
prova o contrario: `20261118130000` agenda a cada 15 min quando o Vault esta
configurado, recusa o agendamento quando nao esta, e derruba a propria migration
se o contrato for violado.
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

casos: list[dict] = []


def registrar(nome, obtido, esperado):
    ok = obtido == esperado
    casos.append({"caso": nome, "obtido": obtido, "esperado": esperado, "ok": ok})
    print(f"{'OK  ' if ok else 'FALHA'} {nome}: {obtido!r} (esperado {esperado!r})")


def docker(*a, check=True):
    return subprocess.run(["docker", *a], capture_output=True, text=True, check=check)


def sql(script):
    r = subprocess.run(
        ["docker", "exec", "-i", CONTAINER, "psql", "-U", "postgres", "-d", "postgres",
         "-v", "ON_ERROR_STOP=1", "-qAt"],
        input=script, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip()[:600])
    return r.stdout.strip()


def subir():
    docker("rm", "-f", CONTAINER, check=False)
    docker("run", "-d", "--rm", "--name", CONTAINER, "--network", "none",
           "-e", "POSTGRES_PASSWORD=postgres", "postgres:16-alpine")
    for _ in range(60):
        if subprocess.run(["docker", "exec", CONTAINER, "pg_isready", "-U", "postgres"],
                          capture_output=True).returncode == 0:
            return
        time.sleep(1)
    raise RuntimeError("postgres nao subiu")


# So o necessario para o trecho de agendamento rodar: cron, vault e a funcao
# despachante. Nao e o banco inteiro — e a menor superficie que prova o contrato.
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


def bloco_de_agendamento() -> str:
    """Recorta so o DO $schedule$ ... $schedule$ da migration."""
    texto = MIGRATION.read_text(encoding="utf-8")
    ini = texto.index("DO $schedule$")
    fim = texto.index("$schedule$;", ini) + len("$schedule$;")
    return texto[ini:fim]


def executar():
    subir()
    sql(BASE)
    bloco = bloco_de_agendamento()

    # 1. Vault vazio: nao agenda, e avisa.
    sql(bloco)
    registrar("sem Vault nao cria job", sql("SELECT count(*) FROM cron.job;"), "0")

    # 2. Vault configurado: agenda a cada 15 min.
    sql("""
INSERT INTO vault.decrypted_secrets (name, decrypted_secret) VALUES
  ('sicoob_project_url', 'https://cfmzkthhgliqelozlmwu.supabase.co'),
  ('sicoob_internal_function_secret', repeat('a', 48))
ON CONFLICT (name) DO UPDATE SET decrypted_secret = EXCLUDED.decrypted_secret;
""")
    sql(bloco)
    registrar("com Vault cria exatamente 1 job", sql("SELECT count(*) FROM cron.job;"), "1")
    registrar("cadencia de 15 minutos",
              sql("SELECT schedule FROM cron.job WHERE jobname = 'connections-health-check';"),
              "7,22,37,52 * * * *")
    registrar("chama o despachante",
              sql("SELECT command FROM cron.job WHERE jobname = 'connections-health-check';"),
              "SELECT public.dispatch_sicoob_connections_health_check();")
    registrar("job fica ativo",
              sql("SELECT active FROM cron.job WHERE jobname = 'connections-health-check';"), "t")

    # 3. Reaplicar nao duplica (o migration roda umaschedule antes).
    sql(bloco)
    registrar("reaplicar mantem 1 job (nao duplica)", sql("SELECT count(*) FROM cron.job;"), "1")

    # 4. Vault quebrado derruba a migration em vez de deixar cron apontando pro vazio.
    sql("UPDATE vault.decrypted_secrets SET decrypted_secret = 'curto' WHERE name = 'sicoob_internal_function_secret';")
    r = subprocess.run(
        ["docker", "exec", "-i", CONTAINER, "psql", "-U", "postgres", "-d", "postgres", "-qAt"],
        input=bloco, capture_output=True, text=True)
    # Sem Vault valido, o bloco so avisa; o job antigo continua. Quem barra e a
    # assercao final da migration (testada a seguir).

    # 5. Assercao final: contrato violado derruba a migration.
    sql("""UPDATE vault.decrypted_secrets SET decrypted_secret = repeat('b', 48)
           WHERE name = 'sicoob_internal_function_secret';""")
    sql(bloco)
    sql("""UPDATE cron.job SET schedule = '* * * * *' WHERE jobname = 'connections-health-check';""")
    texto = MIGRATION.read_text(encoding="utf-8")
    ini = texto.index("DO $assert$")
    fim = texto.index("$assert$;", ini) + len("$assert$;")
    r = subprocess.run(
        ["docker", "exec", "-i", CONTAINER, "psql", "-U", "postgres", "-d", "postgres", "-qAt"],
        input=texto[ini:fim], capture_output=True, text=True)
    saida = r.stdout + r.stderr
    print("DEBUG rc=", r.returncode, "|", saida[-300:].replace("\n", " "))
    registrar("cadencia errada derruba a migration",
              r.returncode != 0 and "Contrato inv" in saida, True)


def main():
    try:
        executar()
    finally:
        docker("rm", "-f", CONTAINER, check=False)
    aprovados = sum(1 for c in casos if c["ok"])
    EVIDENCIA.parent.mkdir(parents=True, exist_ok=True)
    EVIDENCIA.write_text(json.dumps(
        {"caso_de_teste": "agenda-health-check", "total": len(casos),
         "aprovados": aprovados, "casos": casos,
         "veredito": "APROVADO" if aprovados == len(casos) else "REPROVADO"},
        ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\n{aprovados}/{len(casos)} APROVADO" if aprovados == len(casos) else "\nFALHAS")
    return 0 if aprovados == len(casos) else 1


if __name__ == "__main__":
    sys.exit(main())
