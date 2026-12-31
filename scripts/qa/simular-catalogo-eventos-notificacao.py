#!/usr/bin/env python3
"""PLA-T046 — ensaio do catalogo de eventos e do conserto da SIC-114.

O que este ensaio prova, em Postgres de verdade:

1. `notify_internal_event`, como nasceu na SIC-114, referencia
   `public.roles`/`profiles.role_id` — que nao existem. Toda chamada falha.
2. Depois do conserto ela resolve por `user_roles` (a autoridade real),
   deixa o chamador de fora, ignora usuario inativo e ignora papel invalido
   em vez de derrubar a chamada.
3. O catalogo tem uma linha por evento, sem escrita por `authenticated`.
"""
from __future__ import annotations

import json
import subprocess
import sys
import time
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MIGRATION = ROOT / "supabase/migrations/20261228120000_pla_t046_catalogo_eventos_e_outbox.sql"
EVIDENCIA = ROOT / "docs/execucao/evidencias/catalogo-eventos-notificacao.json"
CONTAINER = "pla-t046"
IMG = "postgres:16-alpine"

casos: list[dict] = []


def registrar(nome: str, obtido, esperado) -> None:
    ok = obtido == esperado
    casos.append({"caso": nome, "obtido": obtido, "esperado": esperado, "ok": ok})
    print(f"{'OK  ' if ok else 'FALHA'} {nome}: {obtido!r} (esperado {esperado!r})")


def docker(*args: str, check: bool = True) -> subprocess.CompletedProcess:
    return subprocess.run(["docker", *args], capture_output=True, text=True, check=check)


def sql(script: str) -> str:
    r = subprocess.run(
        ["docker", "exec", "-i", CONTAINER, "psql", "-U", "postgres", "-d", "postgres",
         "-v", "ON_ERROR_STOP=1", "-qAt"],
        input=script, capture_output=True, text=True,
    )
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip()[:800])
    return r.stdout.strip()


def tentar_sql(script: str) -> str:
    r = subprocess.run(
        ["docker", "exec", "-i", CONTAINER, "psql", "-U", "postgres", "-d", "postgres", "-qAt"],
        input=script, capture_output=True, text=True,
    )
    return (r.stdout + r.stderr).strip()


def subir() -> None:
    docker("rm", "-f", CONTAINER, check=False)
    docker("run", "-d", "--rm", "--name", CONTAINER, "--network", "none",
           "-e", "POSTGRES_PASSWORD=postgres", IMG)
    for _ in range(60):
        pronto = subprocess.run(
            ["docker", "exec", CONTAINER, "pg_isready", "-U", "postgres"],
            capture_output=True, text=True,
        )
        if pronto.returncode == 0:
            return
        time.sleep(1)
    raise RuntimeError("postgres nao subiu")


SETUP = """
CREATE EXTENSION IF NOT EXISTS pgcrypto;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
END $$;
DO $$ BEGIN CREATE TYPE public.app_role AS ENUM ('admin','manager','vendedor','supervisor','dev'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  full_name text,
  is_active boolean DEFAULT true,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  title text NOT NULL,
  message text NOT NULL,
  type text NOT NULL DEFAULT 'info',
  category text,
  source_system text NOT NULL,
  source_entity_type text,
  source_entity_id uuid,
  channels text[] DEFAULT ARRAY['in_app'],
  priority integer DEFAULT 0,
  action_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
"""


def executar() -> None:
    subir()
    sql(SETUP)

    # --- 1. A versao original da SIC-114 nunca funcionou ------------------
    original = """
CREATE OR REPLACE FUNCTION public.notify_sic114_original(p_roles text[])
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_total int := 0;
BEGIN
  WITH destinatarios AS (
    SELECT DISTINCT p.id AS user_id
    FROM public.profiles p
    JOIN public.roles r ON r.id = p.role_id
    WHERE r.name = ANY (p_roles)
  ), inseridos AS (
    INSERT INTO public.notifications (user_id, title, message, source_system)
    SELECT d.user_id, 't', 'm', 'compras' FROM destinatarios d RETURNING 1
  ) SELECT count(*) INTO v_total FROM inseridos;
  RETURN v_total;
END $$;
"""
    sql(original)
    saida = tentar_sql("SELECT public.notify_sic114_original(ARRAY['admin']);")
    registrar("a funcao original falha por referenciar public.roles",
              "public.roles does not exist" in saida or "does not exist" in saida, True)

    # --- 2. Dados de cenario ---------------------------------------------
    admin_a = str(uuid.uuid4())
    admin_b = str(uuid.uuid4())
    vendedor = str(uuid.uuid4())
    inativo = str(uuid.uuid4())
    chamador = str(uuid.uuid4())

    sql(f"""
INSERT INTO public.profiles (user_id, full_name, is_active) VALUES
  ('{admin_a}', 'Admin A', true),
  ('{admin_b}', 'Admin B', true),
  ('{vendedor}', 'Vendedor', true),
  ('{inativo}', 'Admin Inativo', false),
  ('{chamador}', 'Chamador Admin', true);
INSERT INTO public.user_roles (user_id, role) VALUES
  ('{admin_a}', 'admin'),
  ('{admin_b}', 'admin'),
  ('{vendedor}', 'vendedor'),
  ('{inativo}', 'admin'),
  ('{chamador}', 'admin');
""")

    # --- 3. Aplica a migration (catalogo + conserto) ----------------------
    sql(MIGRATION.read_text(encoding="utf-8"))

    # `auth.uid()` le a claim do JWT; cada chamada precisa da claim na MESMA sessao.
    SESSAO = f"SET request.jwt.claim.sub = '{chamador}';\n"

    total = sql(SESSAO + """SELECT public.notify_internal_event(
        'Arte aguardando decisao', 'Arte X do pedido Y espera aprovacao',
        'warning', 'arte', 8, ARRAY['in_app'], '/pedidos/1', 'compras', 'order',
        '00000000-0000-0000-0000-000000000001'::uuid, ARRAY['admin']);""")
    # admin_a e admin_b sao avisados; chamador fica de fora; inativo fica de fora.
    registrar("avisa os dois admins ativos e exclui o chamador", total, "2")

    destinatarios = sql("SELECT string_agg(user_id::text, ',' ORDER BY user_id::text) FROM public.notifications;")
    registrar("nenhum aviso para o chamador", str(uuid.UUID(chamador)) in destinatarios, False)
    registrar("nenhum aviso para usuario inativo", str(uuid.UUID(inativo)) in destinatarios, False)
    registrar("admin A avisado", str(uuid.UUID(admin_a)) in destinatarios, True)

    sem_sessao = tentar_sql("SELECT public.notify_internal_event('t','m',p_roles => ARRAY['admin']);")
    registrar("chamada sem sessao e recusada",
              "sessao obrigatoria" in sem_sessao, True)
    vazio = tentar_sql(SESSAO + "SELECT public.notify_internal_event('','m');")
    registrar("titulo vazio e recusado", "obrigatorios" in vazio, True)

    registrar("papel inexistente nao derruba a chamada",
              sql(SESSAO + """SELECT public.notify_internal_event('t','m',p_roles => ARRAY['papel_que_nao_existe']);"""), "0")
    registrar("papel fora do enum e ignorado, o valido vale",
              sql(SESSAO + """SELECT public.notify_internal_event('t2','m2',p_roles => ARRAY['admin','presidente']);"""), "2")

    # --- 4. Catalogo ------------------------------------------------------
    registrar("catalogo tem 9 eventos", sql("SELECT count(*) FROM public.notification_event_catalog;"), "9")
    registrar("todo evento tem pelo menos um destino",
              sql("SELECT count(*) FROM public.notification_event_catalog WHERE array_length(papeis_destino,1) IS NULL;"), "0")
    registrar("so desconto e marcado como transacional",
              sql("SELECT string_agg(evento, ',' ORDER BY evento) FROM public.notification_event_catalog WHERE transacional;"),
              "desconto_decidido,desconto_solicitado")
    registrar("aplica a mesma migration duas vezes sem estragar o catalogo",
              (sql(MIGRATION.read_text(encoding="utf-8")),
               sql("SELECT count(*) FROM public.notification_event_catalog;"))[1], "9")

    # --- 5. RLS: leitura para todos, escrita para ninguem logado ---------
    sql("INSERT INTO public.notification_event_catalog (evento, origem, descricao, papeis_destino, categoria) VALUES ('x','y','z',ARRAY['admin'],'c') ON CONFLICT DO NOTHING;")
    registrar("authenticated so le o catalogo",
              sql("SELECT has_table_privilege('authenticated','public.notification_event_catalog','INSERT');"), "f")
    registrar("authenticated pode ler o catalogo",
              sql("SELECT has_table_privilege('authenticated','public.notification_event_catalog','SELECT');"), "t")
    registrar("policy de leitura existe",
              sql("SELECT count(*) FROM pg_policies WHERE tablename = 'notification_event_catalog';"), "1")
    registrar("RLS ligada no catalogo",
              sql("SELECT relrowsecurity FROM pg_class WHERE relname = 'notification_event_catalog';"), "t")


def gravar_evidencia(resultado: dict) -> None:
    EVIDENCIA.parent.mkdir(parents=True, exist_ok=True)
    EVIDENCIA.write_text(json.dumps(resultado, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> int:
    try:
        executar()
    finally:
        docker("rm", "-f", CONTAINER, check=False)

    aprovados = sum(1 for c in casos if c["ok"])
    resultado = {"caso_de_teste": "catalogo-de-eventos-e-conserto-sic114",
                 "total": len(casos), "aprovados": aprovados, "casos": casos}
    gravar_evidencia(dict(resultado, veredito="APROVADO" if aprovados == len(casos) else "REPROVADO"))
    print(f"\n{aprovados}/{len(casos)} casos APROVADO" if aprovados == len(casos) else f"\n{len(casos)-aprovados} FALHARAM")
    return 0 if aprovados == len(casos) else 1


if __name__ == "__main__":
    sys.exit(main())
