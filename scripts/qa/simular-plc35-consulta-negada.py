#!/usr/bin/env python3
"""PLC-35: prova que `check_query_denials()` dispara sozinho.

Sobe Postgres descartavel (rede desligada, sem porta publicada), recria o
minimo que a funcao toca — incluindo um `pg_stat_statements` de mentira, que
o container nao tem — e executa a migration real.

Cobre a regra que a RPC `log_rls_denial` nao enxerga: consulta recusada pelo
PostgREST (RLS ou permissao de tabela) sem ninguem logando no painel.

Nao toca em producao.
"""
from __future__ import annotations

import json
import subprocess
import sys
import uuid
from pathlib import Path

from postgres_ready import wait_for_postgres

RAIZ = Path(__file__).resolve().parents[2]
MIGRATION = RAIZ / "supabase/migrations/20261227120100_plc35_alerta_hook_silencioso.sql"
CONTAINER = f"sicoob-plc35q-{uuid.uuid4().hex[:10]}"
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

-- Espelho do view no schema `extensions` (onde o Supabase o instala).
CREATE SCHEMA extensions;
CREATE TABLE public._stub_pg_stat (
  query text,
  calls bigint,
  stats_since timestamptz
);
CREATE VIEW extensions.pg_stat_statements AS
  SELECT query, calls, stats_since FROM public._stub_pg_stat;

INSERT INTO public._stub_pg_stat (query, calls, stats_since) VALUES ('noop', 0, now());
INSERT INTO public.user_roles (user_id, role) VALUES ('{ADMIN}', 'admin');
"""


def incidentes(chave: str) -> int:
    return int(sql(f"""
      SELECT count(*) FROM public.workspace_notifications
       WHERE metadata ->> 'incident_key' = '{chave}';
    """) or 0)


def main() -> int:
    if not MIGRATION.exists():
        print(json.dumps({"erro": f"migration ausente: {MIGRATION}"}))
        return 1

    try:
        command(["docker", "run", "--rm", "-d", "--name", CONTAINER,
                 "--network", "none", "-e", "POSTGRES_HOST_AUTH_METHOD=trust",
                 "postgres:16-alpine"])
        wait_for_postgres(command, CONTAINER)
        sql(CONTEXTO)

        corpo = MIGRATION.read_text(encoding="utf-8")
        sql(corpo.split("DO $$", 1)[0])

        verificacoes: dict[str, bool] = {}
        chave = "query_denied:select public.rls_denial_log"

        # 1. Sem negacao registrada: silencio (o painel limpo nao vira ruido).
        sql("SELECT public.check_query_denials();")
        verificacoes["sem_negacao_nao_alerta"] = incidentes(chave) == 0

        # 2. Abaixo do piso (9 chamadas) nao alerta.
        sql("""
          INSERT INTO public._stub_pg_stat (query, calls, stats_since)
          VALUES ('failed to select public.rls_denial_log: new row violates row-level security policy',
                  9, now() - interval '1 minute');
        """)
        sql("SELECT public.check_query_denials();")
        verificacoes["abaixo_do_piso_nao_alerta"] = incidentes(chave) == 0

        # 3. Acima do piso (12 no total) alerta uma vez, para o admin.
        sql("""
          UPDATE public._stub_pg_stat SET calls = 12;
        """)
        sql("SELECT public.check_query_denials();")
        verificacoes["acima_do_piso_alerta"] = incidentes(chave) == 1
        verificacoes["aviso_chega_no_admin"] = int(sql(f"""
          SELECT count(*) FROM public.workspace_notifications
           WHERE user_id = '{ADMIN}' AND category = 'security';
        """) or 0) >= 1

        # 4. Rodar de novo na mesma janela nao duplica.
        sql("SELECT public.check_query_denials();")
        verificacoes["dedupe_por_incident_key"] = incidentes(chave) == 1

        # 5. `permission denied for table` cai na mesma regra.
        sql("""
          INSERT INTO public._stub_pg_stat (query, calls, stats_since)
          VALUES ('failed to update public.quotes: permission denied for table quotes',
                  30, now() - interval '2 minutes');
        """)
        sql("SELECT public.check_query_denials();")
        verificacoes["permissao_negada_alerta"] = (
            incidentes("query_denied:update public.quotes") == 1
        )

        # 6. Estatistica antiga (fora da janela) nao alerta: job quebrado ha
        #    tres dias nao pode acordar o admin hoje.
        sql("""
          INSERT INTO public._stub_pg_stat (query, calls, stats_since)
          VALUES ('failed to delete public.sicoob_orders: new row violates row-level security policy',
                  40, now() - interval '2 days');
        """)
        sql("SELECT public.check_query_denials();")
        verificacoes["estatistica_antiga_nao_alerta"] = incidentes("query_denied:delete public.sicoob_orders") == 0

        # 7. Sem `pg_stat_statements` a funcao devolve indisponivel e nao quebra.
        sql("DROP VIEW extensions.pg_stat_statements;")
        devolvido = sql("SELECT public.check_query_denials() ->> 'status';")
        verificacoes["sem_pg_stat_statements_nao_quebra"] = devolvido == "indisponivel"

        ok = all(verificacoes.values())
        print(json.dumps({"resultado": "aprovado" if ok else "reprovado",
                          "verificacoes": verificacoes}, ensure_ascii=False))
        return 0 if ok else 1
    finally:
        subprocess.run(["docker", "rm", "-f", CONTAINER], capture_output=True, text=True)


if __name__ == "__main__":
    sys.exit(main())
