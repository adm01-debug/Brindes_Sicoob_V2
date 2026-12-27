#!/usr/bin/env python3
"""PLC-35: prova que os dois alertas operacionais disparam sozinhos.

Sobe um Postgres descartavel (rede desligada, sem porta publicada), recria o
minimo de contexto que as funcoes tocam e executa a migration real:

  * `check_rls_denials()` -> cria aviso para admin quando `rls_denial_log`
    passa do piso de 25 negacoes em 15 min para a mesma tabela, e NAO duplica
    o aviso dentro da mesma janela;
  * `check_cron_jobs_failing()` -> cria aviso quando as 2 ultimas execucoes
    concluidas de um job ativo falharam, 1 vez por job a cada 24 h.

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
CORRECAO_CRON = (
    RAIZ / "supabase/migrations/20261226005800_cron_job_health_nome_vem_de_cron_job.sql"
)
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
-- Como no Supabase: funcao nova ja nasce com EXECUTE para anon/authenticated.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;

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
        sql(CORRECAO_CRON.read_text(encoding="utf-8"))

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

        # 4. Falha de cron: as 2 ultimas execucoes concluidas falharam, mesmo
        #    com horas entre elas (job de hora em hora ou diario).
        sql("""
          CREATE SCHEMA cron;
          -- Colunas lidas do pg_cron real: o nome do job so existe em cron.job.
          CREATE TABLE cron.job (
            jobid bigserial PRIMARY KEY, jobname text, active boolean NOT NULL DEFAULT true
          );
          CREATE TABLE cron.job_run_details (
            jobid bigint, runid bigserial PRIMARY KEY, status text,
            return_message text, start_time timestamptz
          );
          INSERT INTO cron.job (jobid, jobname, active) VALUES
            (1, 'de-hora-em-hora', true), (2, 'diario', true), (3, 'recuperado', true),
            (4, 'uma-falha-so', true), (5, 'desligado', false);
          -- A ordem do INSERT define o runid: da execucao mais antiga para a mais nova.
          INSERT INTO cron.job_run_details (jobid, status, return_message, start_time) VALUES
            (1, 'failed', 'erro antigo', now() - interval '65 minutes'),
            (1, 'failed', 'erro novo', now() - interval '5 minutes'),
            (1, 'running', NULL, now()),
            (2, 'failed', 'boom', now() - interval '25 hours'),
            (2, 'failed', 'boom', now() - interval '1 hour'),
            (3, 'failed', 'boom', now() - interval '3 hours'),
            (3, 'failed', 'boom', now() - interval '2 hours'),
            (3, 'succeeded', NULL, now() - interval '1 hour'),
            (4, 'succeeded', NULL, now() - interval '2 hours'),
            (4, 'failed', 'boom', now() - interval '1 hour'),
            (5, 'failed', 'boom', now() - interval '2 hours'),
            (5, 'failed', 'boom', now() - interval '1 hour');
        """)
        alertados = """
          SELECT coalesce(string_agg(metadata ->> 'job', ',' ORDER BY metadata ->> 'job'), '')
            FROM public.workspace_notifications
           WHERE metadata ->> 'incident_key' LIKE 'cron_job_failing:%';
        """
        sql("SELECT public.check_cron_jobs_failing();")
        verificacoes["cron_falhando_alerta"] = sql(alertados) == "de-hora-em-hora,diario"
        verificacoes["aviso_traz_o_erro_mais_recente"] = sql("""
          SELECT message LIKE '%Ultimo erro: erro novo' FROM public.workspace_notifications
           WHERE metadata ->> 'job' = 'de-hora-em-hora';
        """) == "t"

        # 5. Nao repete dentro de 24 h; passado o prazo, avisa de novo.
        sql("SELECT public.check_cron_jobs_failing();")
        verificacoes["cron_nao_repete_em_24h"] = sql(alertados) == "de-hora-em-hora,diario"
        sql("""
          UPDATE public.workspace_notifications SET created_at = now() - interval '25 hours'
           WHERE metadata ->> 'job' = 'diario';
        """)
        sql("SELECT public.check_cron_jobs_failing();")
        verificacoes["cron_repete_depois_de_24h"] = (
            sql(alertados) == "de-hora-em-hora,diario,diario"
        )

        # 6. O aviso chega para o admin (o canal tem que ter destinatario).
        destinatarios = sql(f"""
          SELECT count(*) FROM public.workspace_notifications WHERE user_id = '{ADMIN}';
        """)
        verificacoes["aviso_chega_no_admin"] = int(destinatarios) >= 1

        # 7. Visitante e usuario logado nao chamam as funcoes direto.
        for nome, chave in (("check_cron_jobs_failing", "cron"), ("check_rls_denials", "rls")):
            aberta = sql(f"""
              SELECT has_function_privilege('anon', 'public.{nome}()', 'execute')
                  OR has_function_privilege('authenticated', 'public.{nome}()', 'execute');
            """)
            verificacoes[f"{chave}_fechada_para_anon_e_authenticated"] = aberta == "f"

        ok = all(verificacoes.values())
        print(json.dumps({"resultado": "aprovado" if ok else "reprovado",
                          "verificacoes": verificacoes}, ensure_ascii=False))
        return 0 if ok else 1
    finally:
        subprocess.run(["docker", "rm", "-f", "-v", CONTAINER], capture_output=True, text=True)


if __name__ == "__main__":
    sys.exit(main())