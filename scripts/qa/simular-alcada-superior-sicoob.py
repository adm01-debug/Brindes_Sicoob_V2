#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Valida o teto de alcada superior na decisao de aprovacao Sicoob (VAR-202)."""
from pathlib import Path
import subprocess
import uuid

from postgres_ready import wait_for_postgres

CONTAINER = "sicoob-alcada-superior-" + uuid.uuid4().hex[:10]
ROOT = Path(__file__).resolve().parents[2]
FIXTURE = ROOT / "tests/scenarios/sql/sicoob-approval-policy-fixture.sql"
MIGRATIONS = [
    ROOT / "supabase/migrations/20260911143000_sicoob_order_budget_atomicity.sql",
    ROOT / "supabase/migrations/20260912120000_sicoob_approval_policy_guards.sql",
    ROOT / "supabase/migrations/20261207400000_alcada_superior_sem_ramo_aberto_a_todos.sql",
]

COOP = "20000000-0000-0000-0000-000000000001"
PA = "30000000-0000-0000-0000-000000000001"
GERENTE = "10000000-0000-0000-0000-000000000001"
COMPRADOR = "10000000-0000-0000-0000-000000000002"
OUTRO_PA = "10000000-0000-0000-0000-000000000003"
OUTRO_COOP_GESTOR = "10000000-0000-0000-0000-000000000004"
SEM_PAPEL = "10000000-0000-0000-0000-000000000005"
OUTRA_COOP = "20000000-0000-0000-0000-000000000002"


def command(args, **kw):
    kw.setdefault("check", False)
    return subprocess.run(args, text=True, capture_output=True, **kw)


def sql(statement):
    r = subprocess.run(
        ["docker", "exec", "-i", CONTAINER, "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-At"],
        input=statement, text=True, capture_output=True, check=False)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip())
    return r.stdout


def scalar(statement):
    vals = [l for l in sql(statement).splitlines() if l and l not in {"SET", "RESET"}]
    return vals[-1] if vals else None


def main():
    command(["docker", "run", "--rm", "-d", "--name", CONTAINER, "--network", "none",
             "-e", "POSTGRES_HOST_AUTH_METHOD=trust", "postgres:17-alpine"])
    wait_for_postgres(command, CONTAINER)
    sql(FIXTURE.read_text())
    sql("ALTER TABLE public.cooperativas ADD COLUMN IF NOT EXISTS "
        "alcada_superior_threshold numeric DEFAULT 50000.00;")
    for mig in MIGRATIONS:
        sql(mig.read_text())

    sql("""
      INSERT INTO auth.users(id) VALUES ('%s'),('%s'),('%s');
      INSERT INTO public.cooperativas(id, name, alcada_superior_threshold)
        VALUES ('%s', 'Coop A', 50000);
      INSERT INTO public.postos_atendimento(id, cooperativa_id, nome)
        VALUES ('%s', '%s', 'PA A');
      INSERT INTO public.profiles(user_id, cooperativa_id, pa_id, is_active) VALUES
        ('%s', '%s', '%s', true),
        ('%s', '%s', NULL, true),
        ('%s', '%s', gen_random_uuid(), true);
      INSERT INTO public.user_roles(user_id, role) VALUES
        ('%s', 'gerente_pa'), ('%s', 'gestor_compras'), ('%s', 'gerente_pa');
    """ % (GERENTE, COMPRADOR, OUTRO_PA, COOP, PA, COOP,
           GERENTE, COOP, PA, COMPRADOR, COOP, OUTRO_PA, COOP,
           GERENTE, COMPRADOR, OUTRO_PA))

    # Atores extras do ramo board_only: gestor de OUTRA cooperativa e usuario ativo sem papel de compras.
    sql("""
      INSERT INTO auth.users(id) VALUES ('%s'),('%s');
      INSERT INTO public.cooperativas(id, name, alcada_superior_threshold) VALUES ('%s', 'Coop B', 50000);
      INSERT INTO public.profiles(user_id, cooperativa_id, pa_id, is_active) VALUES
        ('%s', '%s', NULL, true),
        ('%s', '%s', NULL, true);
      INSERT INTO public.user_roles(user_id, role) VALUES ('%s', 'gestor_compras');
    """ % (OUTRO_COOP_GESTOR, SEM_PAPEL, OUTRA_COOP,
           OUTRO_COOP_GESTOR, OUTRA_COOP, SEM_PAPEL, COOP, OUTRO_COOP_GESTOR))

    def pedido(valor, status="waiting_approval", criador=COMPRADOR):
        oid = str(uuid.uuid4())
        sql("INSERT INTO public.sicoob_orders(id, cooperative_id, pa_id, created_by, status, total_amount) "
            "VALUES ('%s', '%s', '%s', '%s', '%s', %s);" % (oid, COOP, PA, criador, status, valor))
        return oid

    def pode(ator, oid, board=False, ignora=None):
        if ignora is None:
            return scalar("SELECT public.sicoob_actor_can_approve('%s'::uuid,'%s'::uuid,%s);" % (ator, oid, board))
        return scalar("SELECT public.sicoob_actor_can_approve('%s'::uuid,'%s'::uuid,%s,%s);" % (ator, oid, board, ignora))

    assinaturas = sql("SELECT string_agg(oid::regprocedure::text, ' | ' ORDER BY 1) FROM pg_proc "
                      "WHERE proname='sicoob_actor_can_approve';").strip()

    casos = [
        ("sobrecarga sem teto foi removida",
         assinaturas == "sicoob_actor_can_approve(uuid,uuid,boolean,boolean)"),
        ("gerente_pa abaixo do teto autoriza",
         pode(GERENTE, pedido(10000)) == 't'),
        ("gerente_pa acima do teto NAO autoriza",
         pode(GERENTE, pedido(80000)) == 'f'),
        ("board_only acima do teto autoriza",
         pode(COMPRADOR, pedido(80000, 'escalated_to_board', GERENTE), True) == 't'),
        ("board_only: gestor de compras de OUTRA cooperativa NAO autoriza",
         pode(OUTRO_COOP_GESTOR, pedido(80000, 'escalated_to_board', GERENTE), True) == 'f'),
        ("board_only: usuario ativo sem papel de compras NAO autoriza",
         pode(SEM_PAPEL, pedido(80000, 'escalated_to_board', GERENTE), True) == 'f'),
        ("sem board_only acima do teto NAO autoriza",
         pode(COMPRADOR, pedido(80000, 'escalated_to_board', GERENTE)) == 'f'),
        ("valor igual ao teto autoriza",
         pode(GERENTE, pedido(50000)) == 't'),
        ("p_ignore_upper_ceiling=true ignora teto",
         pode(GERENTE, pedido(80000), False, True) == 't'),
        ("gerente de outro PA continua barrado",
         pode(OUTRO_PA, pedido(1000)) == 'f'),
        ("funcao de flow status continua sem trigger",
         scalar("SELECT count(*) FROM pg_trigger WHERE tgfoid="
                "'public.determine_sicoob_order_flow_status()'::regprocedure;") == '0'),
    ]

    falhas = [c for c in casos if not c[1]]
    for nome, ok in casos:
        print("  [%s] %s" % ("OK" if ok else "FALHOU", nome))
    print("\n%d/%d casos passaram" % (len(casos) - len(falhas), len(casos)))
    return 1 if falhas else 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    finally:
        subprocess.run(["docker", "rm", "-f", "-v", CONTAINER], capture_output=True)