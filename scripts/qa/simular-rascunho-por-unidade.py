#!/usr/bin/env python3
"""PLA-T043 — o rascunho do simulador pertence a unidade e expira?

Antes a tabela `simulator_wizard_drafts` so tinha `user_id`: quem trabalhava em
duas cooperativas via a lista misturada, e o rascunho nunca saia (a tabela so
crescia). O ensaio aplica a migration num Postgres descartavel e prova que:
o rascunho nasce preso a unidade, a leitura de uma unidade nao enxerga a outra,
o prazo e renovado a cada edicao e o purge remove so o que venceu.
"""
from __future__ import annotations

import json
import subprocess
import sys
import time
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MIG = ROOT / "supabase/migrations/20261228170000_pla_t043_rascunho_por_unidade_e_expiracao.sql"
EVID = ROOT / "docs/execucao/evidencias/rascunho-por-unidade-e-expiracao.json"
C = "plat043-rascunho"
casos: list[dict] = []


def registrar(nome, obtido, esperado):
    ok = obtido == esperado
    casos.append({"caso": nome, "obtido": obtido, "esperado": esperado, "ok": ok})
    print(f"{'OK  ' if ok else 'FALHA'} {nome}: {obtido!r} (esperado {esperado!r})")


def docker(*a, check=True):
    return subprocess.run(["docker", *a], capture_output=True, text=True, check=check)


def _psql(script):
    return subprocess.run(
        ["docker", "exec", "-i", C, "psql", "-U", "postgres", "-d", "postgres",
         "-v", "ON_ERROR_STOP=1", "-qAt"],
        input=script, capture_output=True, text=True)


def sql(script):
    r = _psql(script)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip()[:700])
    return r.stdout.strip()


# Simula a sessao do PostgREST: a policy usa auth.uid(), que aqui vira um GUC.
COMO_USUARIO = r"""
BEGIN;
SET LOCAL ROLE authenticated;
DO $$ BEGIN PERFORM set_config('request.jwt.claims', json_build_object('sub', '{uid}')::text, true); END $$;
"""


def como(uid, consulta):
    return sql(COMO_USUARIO.format(uid=uid) + consulta + ";\nCOMMIT;")


def subir():
    docker("rm", "-f", C, check=False)
    docker("run", "-d", "--rm", "--name", C, "--network", "none",
           "-e", "POSTGRES_PASSWORD=postgres", "postgres:16-alpine")
    for _ in range(120):
        if _psql("SELECT 1;").returncode == 0:
            return
        time.sleep(1)
    raise RuntimeError("postgres nao subiu")


BASE = """
CREATE EXTENSION IF NOT EXISTS pgcrypto;
DO $$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
-- auth.uid() no banco de verdade le o claim; aqui, o mesmo GUC que o COMO_USUARIO seta.
CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', '')::uuid $$;
-- A tabela como era antes da migration: o alvo real do ALTER.
CREATE TABLE public.simulator_wizard_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text,
  product_data jsonb,
  quantity integer,
  personalizations jsonb,
  wizard_step text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Helper que a policy de INSERT usa, como esta na 20260502143127.
CREATE TABLE public.profiles (user_id uuid PRIMARY KEY, cooperativa_id uuid);
CREATE OR REPLACE FUNCTION public.current_user_cooperativa_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT cooperativa_id FROM public.profiles WHERE user_id = auth.uid() LIMIT 1;
$$;
GRANT EXECUTE ON FUNCTION public.current_user_cooperativa_id() TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.simulator_wizard_drafts TO authenticated;
ALTER TABLE public.simulator_wizard_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own drafts" ON public.simulator_wizard_drafts
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users can insert own drafts" ON public.simulator_wizard_drafts
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users can update own drafts" ON public.simulator_wizard_drafts
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users can delete own drafts" ON public.simulator_wizard_drafts
  FOR DELETE TO authenticated USING (user_id = auth.uid());
"""


def executar():
    subir()
    sql(BASE)

    vendedor = str(uuid.uuid4())
    cooperativa_a = str(uuid.uuid4())
    cooperativa_b = str(uuid.uuid4())

    sql("INSERT INTO public.profiles (user_id, cooperativa_id) VALUES ('%s', '%s');"
        % (vendedor, cooperativa_a))

    # Um rascunho antigo, de antes da migration, para provar o backfill.
    antigo = sql("INSERT INTO public.simulator_wizard_drafts (user_id, title, updated_at) "
                 "VALUES ('%s', 'Antigo', now() - interval '90 days') RETURNING id;" % vendedor)

    sql(MIG.read_text(encoding="utf-8"))

    registrar("coluna unit_id existe",
              sql("SELECT count(*) FROM information_schema.columns WHERE table_name='simulator_wizard_drafts' AND column_name='unit_id';"), "1")
    registrar("coluna expires_at existe",
              sql("SELECT count(*) FROM information_schema.columns WHERE table_name='simulator_wizard_drafts' AND column_name='expires_at';"), "1")

    # Backfill: 30 dias depois da ultima edicao, nao 30 dias a partir de hoje.
    # O rascunho de 90 dias atras ja nasce vencido — e isso que o purge deve pegar.
    registrar("rascunho antigo ja nasce vencido",
              sql("SELECT expires_at < now() FROM public.simulator_wizard_drafts WHERE id = '%s';" % antigo), "t")

    como(vendedor, "INSERT INTO public.simulator_wizard_drafts (user_id, unit_id, title) "
                   "VALUES ('%s', '%s', 'Da A')" % (vendedor, cooperativa_a))
    outro = str(uuid.uuid4())
    sql("INSERT INTO public.profiles (user_id, cooperativa_id) VALUES ('%s', '%s');"
        % (outro, cooperativa_b))
    como(outro, "INSERT INTO public.simulator_wizard_drafts (user_id, unit_id, title) "
                "VALUES ('%s', '%s', 'Da B')" % (outro, cooperativa_b))

    # A leitura do app: usuario + unidade ativa.
    registrar("unidade A ve so o proprio rascunho",
              como(vendedor, "SELECT string_agg(title, ',') FROM public.simulator_wizard_drafts "
                             "WHERE user_id = '%s' AND unit_id = '%s' AND expires_at > now();"
                   % (vendedor, cooperativa_a)), "Da A")
    registrar("o vendedor da A nao enxerga o rascunho da B",
              como(vendedor, "SELECT count(*) FROM public.simulator_wizard_drafts "
                             "WHERE title = 'Da B';"), "0")
    registrar("a unidade B ve o proprio rascunho",
              como(outro, "SELECT string_agg(title, ',') FROM public.simulator_wizard_drafts "
                          "WHERE unit_id = '%s' AND expires_at > now();" % cooperativa_b), "Da B")

    # RLS: outro usuario nao enxerga nada, mesmo sabendo a unidade.
    intruso = str(uuid.uuid4())
    registrar("outro usuario nao ve o rascunho alheio",
              como(intruso, "SELECT count(*) FROM public.simulator_wizard_drafts WHERE unit_id = '%s';" % cooperativa_a), "0")
    registrou = _psql(COMO_USUARIO.format(uid=intruso) +
                      "INSERT INTO public.simulator_wizard_drafts (user_id, unit_id, title) "
                      "VALUES ('%s', '%s', 'Invasao');\nCOMMIT;" % (vendedor, cooperativa_a))
    registrar("e nao consegue gravar rascunho no nome de outro", registrou.returncode != 0, True)

    # Expiracao: rascunho vencido nao aparece na leitura do app.
    vencido = como(vendedor,
        "WITH novo AS (INSERT INTO public.simulator_wizard_drafts (user_id, unit_id, title) "
        "VALUES ('%s', '%s', 'Vencido') RETURNING id) "
        "SELECT id FROM novo" % (vendedor, cooperativa_a))
    sql("UPDATE public.simulator_wizard_drafts SET expires_at = now() - interval '1 minute' WHERE id = '%s';" % vencido)
    registrar("rascunho vencido some da lista do vendedor",
              como(vendedor, "SELECT count(*) FROM public.simulator_wizard_drafts "
                             "WHERE user_id = '%s' AND unit_id = '%s' AND expires_at > now();" % (vendedor, cooperativa_a)), "1")
    registrar("mas continua no banco ate o purge",
              sql("SELECT count(*) FROM public.simulator_wizard_drafts WHERE id = '%s';" % vencido), "1")

    # Renovacao: reaproveitar o rascunho vale mais 30 dias.
    antes = sql("SELECT expires_at FROM public.simulator_wizard_drafts WHERE title = 'Da A';")
    sql("UPDATE public.simulator_wizard_drafts SET quantity = 5 WHERE title = 'Da A';")
    depois = sql("SELECT expires_at > now() + interval '29 days' FROM public.simulator_wizard_drafts WHERE title = 'Da A';")
    registrar("editar o rascunho renova o prazo", depois, "t")
    registrar("e o prazo de fato mudou", antes != sql("SELECT expires_at FROM public.simulator_wizard_drafts WHERE title = 'Da A';"), True)
    # Sem esta guarda `expires_at` fica imutavel e o purge nunca teria o que apagar.
    sql("UPDATE public.simulator_wizard_drafts SET expires_at = now() - interval '1 minute' WHERE title = 'Da A';")
    registrar("prazo ajustado a mao nao e desfeito pelo trigger",
              sql("SELECT expires_at < now() FROM public.simulator_wizard_drafts WHERE title = 'Da A';"), "t")
    sql("UPDATE public.simulator_wizard_drafts SET expires_at = now() + interval '30 days' WHERE title = 'Da A';")

    # Purge: remove vencidos e apenas eles.
    restantes = sql("SELECT count(*) FROM public.simulator_wizard_drafts WHERE title IN ('Da A','Da B');")
    registrar("os dois rascunhos vivos existem antes do purge", restantes, "2")
    sql("SELECT public.purge_expired_simulator_wizard_drafts();")
    registrar("purge remove o vencido",
              sql("SELECT count(*) FROM public.simulator_wizard_drafts WHERE id = '%s';" % vencido), "0")
    registrar("purge remove o rascunho abandonado de 90 dias",
              sql("SELECT count(*) FROM public.simulator_wizard_drafts WHERE id = '%s';" % antigo), "0")
    registrar("purge preserva os rascunhos vivos",
              sql("SELECT count(*) FROM public.simulator_wizard_drafts WHERE title IN ('Da A','Da B');"), restantes)

    # A rotina de limpeza nao pode estar aberta ao publico.
    registrar("purge nao e executavel pelo app",
              sql("SELECT has_function_privilege('authenticated', 'public.purge_expired_simulator_wizard_drafts()', 'EXECUTE');"), "f")
    registrar("purge e executavel pelo service_role",
              sql("SELECT has_function_privilege('service_role', 'public.purge_expired_simulator_wizard_drafts()', 'EXECUTE');"), "t")


def main():
    try:
        executar()
    finally:
        docker("rm", "-f", C, check=False)
    ok = sum(1 for c in casos if c["ok"])
    EVID.parent.mkdir(parents=True, exist_ok=True)
    EVID.write_text(json.dumps({"caso_de_teste": "rascunho-por-unidade-e-expiracao", "total": len(casos),
        "aprovados": ok, "casos": casos,
        "veredito": "APROVADO" if ok == len(casos) else "REPROVADO"}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8")
    print(f"\n{ok}/{len(casos)} APROVADO" if ok == len(casos) else "\nFALHAS")
    return 0 if ok == len(casos) else 1


if __name__ == "__main__":
    sys.exit(main())