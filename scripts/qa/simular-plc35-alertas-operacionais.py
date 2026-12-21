#!/usr/bin/env python3
"""PLC-35: prova que os dois alertas operacionais disparam sozinhos.

Sobe um Postgres descartavel (rede desligada, sem porta publicada), recria o
minimo de contexto que as funcoes tocam e executa a migration real:

  * `check_rls_denials()` -> cria aviso para admin quando `rls_denial_log`
    passa do piso de 25 negacoes em 15 min para a mesma tabela, e NAO duplica
    o aviso dentro da mesma janela;
  * `check_cron_jobs_failing()` -> cria aviso quando um job falha 2+ vezes em
    1 hora.

Nao toca em producao.
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
import uuid
from pathlib import Path

from postgres_ready import wait_for_postgres

RAIZ = Path(__file__).resolve().parents[2]
MIGRATION = RAIZ / "supabase/migrations/20261216230000_plc35_alertas_operacionais.sql"
CONTAINER = f"sicoob-plc35-{uuid.uuid4().hex[:10]}"
ADMIN = str(uuid.uuid4())


def command(args, *, stdin=None, check=True):
    return subprocess.run(args, input=stdin, check=check, capture_output=True, text=True)


def sql(texto: str):
    resultado = subprocess.run(
        ["docker", "exec", "-i", CONTAINER, "psql", "-U", "postgres", "-d", "postgres",
         "-v", "ON_ERROR_STOP=1", "-At", "-q"],
        input=texto, capture_output=True, text=True,
    )
    if resultado.returncode != 0:
        raise RuntimeError(f"SQL falhou:\n{texto}\n{resultado.stderr}")
    return resultado.stdout.strip()


CONTEXTO = f"""
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE ROLE anon NOLOGIN;

CREATE TABLE public.user_roles (
  user_id uuid NOT NULL,
  role text NOT NULL
);

CREATE TABLE public.workspace_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  type text NOT NULL DEFAULT 'info',
  category text NOT NULL DEFAULT 'system',
  is_read boolean NOT NULL DEFAULT false,
  action_url text,
  metadata jsonb DEFAULT '{{}}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.rls_denial_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  table_name text NOT NULL,
  operation text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.user_roles (user_id, role) VALUES ('{ADMIN}', 'admin');
"""


def main() -> int:
    if not MIGRATION.exists():
        print(json.dumps({"erro": f"migration ausente: {MIGRATION}"}))
        return 1

    try:
        command(["docker", "run", "--rm", "-d", "--name", CONTAINER,
                 "--network", "none", "-e", "POSTGRES_HOST_AUTH_METHOD=trust",
                 "postgres:16-alpine"])
        # `pg_isready` sozinho responde durante o initdb, quando o entrypoint
        # ainda mantem um servidor temporario que sera derrubado: aceitar esse
        # primeiro sinal fazia o `sql()` seguinte morrer com "connection to
        # server on socket ... No such file or directory" e derrubar o job
        # inteiro (PRs #1121 e #1125, as duas em arquivos sem relacao com banco).
        # O helper compartilhado so libera com o marcador de fim do initdb.
        wait_for_postgres(command, CONTAINER)
        sql(CONTEXTO)

        corpo = MIGRATION.read_text(encoding="utf-8")
        # O bloco de agendamento usa pg_cron, que nao existe no container: aqui
        # interessa o corpo das funcoes, nao o schedule (o CI cobre o schedule).
        cortado = corpo.split("DO $$", 1)[0]
        sql(cortado)

        verificacoes: dict[str, bool] = {}

        # 1. Abaixo do piso: nenhum aviso.
        sql("""
          INSERT INTO public.rls_denial_log (user_id, table_name, operation)
          SELECT gen_random_uuid(), 'quotes', 'SELECT' FROM generate_series(1, 10);
        """)
        sql("SELECT public.check_rls_denials();")
        abaixo = sql("SELECT count(*) FROM public.workspace_notifications;")
        verificacoes["abaixo_do_piso_nao_alerta"] = abaixo == "0"

        # 2. Acima do piso: um aviso.
        sql("""
          INSERT INTO public.rls_denial_log (user_id, table_name, operation)
          SELECT gen_random_uuid(), 'quotes', 'SELECT' FROM generate_series(1, 20);
        """)
        sql("SELECT public.check_rls_denials();")
        acima = sql("""
          SELECT count(*) FROM public.workspace_notifications
           WHERE metadata ->> 'incident_key' = 'rls_denial_burst:quotes';
        """)
        verificacoes["acima_do_piso_alerta"] = acima == "1"

        # 3. Rodar de novo na mesma janela: nao duplica.
        sql("SELECT public.check_rls_denials();")
        repetido = sql("""
          SELECT count(*) FROM public.workspace_notifications
           WHERE metadata ->> 'incident_key' = 'rls_denial_burst:quotes';
        """)
        verificacoes["dedupe_por_incident_key"] = repetido == "1"

        # 4. Falha de cron: 2 falhas na ultima hora alertam.
        sql("""
          CREATE SCHEMA cron;
          CREATE TABLE cron.job_run_details (
            jobname text, start_time timestamptz, status text, return_message text
          );
          INSERT INTO cron.job_run_details VALUES
            ('sicoob-rls-denial-health', now() - interval '20 minutes', 'failed', 'boom'),
            ('sicoob-rls-denial-health', now() - interval '5 minutes', 'failed', 'boom'),
            ('sicoob-webhook-health', now() - interval '5 minutes', 'succeeded', NULL);
        """)
        sql("SELECT public.check_cron_jobs_failing();")
        cron = sql("""
          SELECT count(*) FROM public.workspace_notifications
           WHERE metadata ->> 'incident_key' = 'cron_job_failing:sicoob-rls-denial-health';
        """)
        verificacoes["cron_falhando_alerta"] = cron == "1"

        # 5. Job bem-sucedido nao vira aviso.
        silencioso = sql("""
          SELECT count(*) FROM public.workspace_notifications
           WHERE metadata ->> 'incident_key' = 'cron_job_failing:sicoob-webhook-health';
        """)
        verificacoes["cron_saudavel_nao_alerta"] = silencioso == "0"

        # 6. O aviso chega para o admin (o canal tem que ter destinatario).
        destinatarios = sql(f"""
          SELECT count(*) FROM public.workspace_notifications WHERE user_id = '{ADMIN}';
        """)
        verificacoes["aviso_chega_no_admin"] = int(destinatarios) >= 1

        ok = all(verificacoes.values())
        print(json.dumps({"resultado": "aprovado" if ok else "reprovado",
                          "verificacoes": verificacoes}, ensure_ascii=False))
        return 0 if ok else 1
    finally:
        subprocess.run(["docker", "rm", "-f", CONTAINER], capture_output=True, text=True)


if __name__ == "__main__":
    sys.exit(main())