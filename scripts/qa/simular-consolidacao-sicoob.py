#!/usr/bin/env python3
"""Valida consolidação, destinos e recebimentos parciais sem rede."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import subprocess
import time
import uuid
from evidencia import gravar as gravar_evidencia
from postgres_ready import wait_for_postgres

ROOT = Path(__file__).resolve().parents[2]
CONTAINER = "sicoob-consolidation-" + uuid.uuid4().hex[:10]
FIXTURE = ROOT / "tests/scenarios/sql/sicoob-consolidation-fixture.sql"
MIGRATION = ROOT / "supabase/migrations/20260912190000_sicoob_consolidation_distribution.sql"
FOLLOWUP_MIGRATION = ROOT / "supabase/migrations/20260913120004_sicoob_consolidation_distribution_followup.sql"
POLICY_WRAPPER_MIGRATION = ROOT / "supabase/migrations/20260922224000_sicoob_policy_helper_wrappers.sql"
REFERENTIAL_INTEGRITY_MIGRATION = ROOT / "supabase/migrations/20260922224900_consolidation_referential_integrity.sql"
CONCURRENCY_MIGRATION = ROOT / "supabase/migrations/20260927213000_sicoob_consolidation_concurrency.sql"
EVIDENCE = ROOT / "docs/execucao/evidencias/consolidacao-sicoob.json"
MANAGER = "11111111-1111-1111-1111-111111111111"
SELLER = "22222222-2222-2222-2222-222222222222"
PA_RECEIVER = "33333333-3333-3333-3333-333333333333"
OUTSIDER = "44444444-4444-4444-4444-444444444444"
OTHER_SELLER = "55555555-5555-5555-5555-555555555555"
COOP = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
OTHER_COOP = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
PA1 = "c1111111-1111-1111-1111-111111111111"
PA2 = "c2222222-2222-2222-2222-222222222222"
ORDER1 = "d1111111-1111-1111-1111-111111111111"
ORDER2 = "d2222222-2222-2222-2222-222222222222"
BAD_ORDER = "d3333333-3333-3333-3333-333333333333"
ITEM1 = "e1111111-1111-1111-1111-111111111111"
ITEM2 = "e2222222-2222-2222-2222-222222222222"
KEY = "f1111111-1111-1111-1111-111111111111"
RECEIPT_KEY_1 = "f3111111-1111-1111-1111-111111111111"
RECEIPT_KEY_2 = "f3222222-2222-2222-2222-222222222222"
RECEIPT_KEY_3 = "f3333333-3333-3333-3333-333333333333"


def command(args, *, stdin=None, check=True):
    return subprocess.run(args, input=stdin, text=True, capture_output=True, check=check)


def sql(statement, *, check=True):
    response = None
    for _ in range(20):
        response = command([
            "docker", "exec", "-i", CONTAINER, "psql", "-U", "postgres",
            "-v", "ON_ERROR_STOP=1", "-At",
        ], stdin=statement, check=False)
        if response.returncode != 2:
            break
        time.sleep(0.5)
    if check and response.returncode != 0:
        raise RuntimeError(response.stderr.strip())
    return response


def actor_sql(actor, statement, *, check=True):
    return sql(f"SET request.jwt.claim.sub = '{actor}';\n{statement}", check=check)


def rls_actor_sql(actor, statement, *, check=True):
    return sql(f"SET ROLE authenticated;\nSET request.jwt.claim.sub = '{actor}';\n{statement}\nRESET ROLE;", check=check)


def scalar(response):
    values = [line for line in response.stdout.splitlines() if line and line not in ("SET", "RESET")]
    if not values:
        raise RuntimeError("A consulta não retornou valor")
    return values[-1]


result = {
    "ambiente": "PostgreSQL 16 descartável, --network none; somente dados sintéticos",
    "migracoes": [
        str(MIGRATION.relative_to(ROOT)),
        str(CONCURRENCY_MIGRATION.relative_to(ROOT)),
    ],
}
if EVIDENCE.exists():
    previous_result = json.loads(EVIDENCE.read_text())
    canonical_database = previous_result.get("banco_canonico_de_construcao")
    migration_sha256 = hashlib.sha256(CONCURRENCY_MIGRATION.read_bytes()).hexdigest()
    if canonical_database and canonical_database.get("sha256") == migration_sha256:
        result["banco_canonico_de_construcao"] = canonical_database

try:
    command([
        "docker", "run", "--rm", "-d", "--name", CONTAINER,
        "--network", "none", "-e", "POSTGRES_HOST_AUTH_METHOD=trust", "postgres:16-alpine",
    ])
    wait_for_postgres(command, CONTAINER)

    sql(FIXTURE.read_text())
    sql(f"""
      CREATE TABLE public.cooperativas (id uuid PRIMARY KEY);
      INSERT INTO public.cooperativas (id) VALUES ('{COOP}'), ('{OTHER_COOP}');
    """)
    sql(MIGRATION.read_text())
    sql(FOLLOWUP_MIGRATION.read_text())
    sql("""
      REVOKE EXECUTE ON FUNCTION public.sicoob_actor_can_manage_consolidation(uuid,uuid) FROM PUBLIC, anon, authenticated;
      REVOKE EXECUTE ON FUNCTION public.sicoob_actor_can_receive_consolidation(uuid,uuid) FROM PUBLIC, anon, authenticated;
      REVOKE EXECUTE ON FUNCTION public.sicoob_actor_can_receive_destination(uuid,uuid) FROM PUBLIC, anon, authenticated;
      REVOKE EXECUTE ON FUNCTION public.sicoob_actor_can_view_all_consolidation(uuid,uuid) FROM PUBLIC, anon, authenticated;
    """)
    sql(POLICY_WRAPPER_MIGRATION.read_text())
    sql(REFERENTIAL_INTEGRITY_MIGRATION.read_text())
    sql(CONCURRENCY_MIGRATION.read_text())
    sql(f"""
      INSERT INTO auth.users VALUES ('{MANAGER}'), ('{SELLER}'), ('{PA_RECEIVER}'), ('{OUTSIDER}'), ('{OTHER_SELLER}');
      INSERT INTO public.user_roles VALUES
        ('{MANAGER}', 'gestor_compras'), ('{SELLER}', 'vendedor'),
        ('{PA_RECEIVER}', 'gerente_pa'), ('{OUTSIDER}', 'gerente_pa'), ('{OTHER_SELLER}', 'vendedor');
      INSERT INTO public.profiles VALUES
        ('{MANAGER}', '{MANAGER}', true, NULL, '{COOP}', NULL),
        ('{SELLER}', '{SELLER}', true, NULL, '{COOP}', NULL),
        ('{PA_RECEIVER}', '{PA_RECEIVER}', true, NULL, '{COOP}', '{PA1}'),
        ('{OUTSIDER}', '{OUTSIDER}', true, NULL, '{OTHER_COOP}', NULL),
        ('{OTHER_SELLER}', '{OTHER_SELLER}', true, NULL, '{OTHER_COOP}', NULL);
      INSERT INTO public.postos_atendimento VALUES
        ('{PA1}', '{COOP}', 'PA Centro', '001', 'Rua Um', 'Goiânia', 'GO', true),
        ('{PA2}', '{COOP}', 'PA Norte', '002', 'Rua Dois', 'Goiânia', 'GO', true);
      INSERT INTO public.sicoob_orders (id, cooperative_id, pa_id, total_amount, status) VALUES
        ('{ORDER1}', '{COOP}', '{PA1}', 100, 'confirmed'),
        ('{ORDER2}', '{COOP}', '{PA2}', 50, 'confirmed'),
        ('{BAD_ORDER}', '{OTHER_COOP}', '{PA2}', 10, 'draft');
      INSERT INTO public.sicoob_order_items VALUES
        ('{ITEM1}', '{ORDER1}', 'Caneca', 10),
        ('{ITEM2}', '{ORDER2}', 'Caderno', 5);
      GRANT USAGE ON SCHEMA public TO authenticated;
      GRANT SELECT ON public.order_consolidations, public.order_consolidation_orders,
        public.sicoob_delivery_destinations, public.sicoob_delivery_allocations,
        public.sicoob_delivery_receipt_events, public.sicoob_order_items TO authenticated;
    """)

    assert scalar(sql("""
      SELECT has_function_privilege(
        'authenticated', 'public.sicoob_actor_can_manage_consolidation(uuid,uuid)', 'EXECUTE'
      )::text;
    """)) == "false"
    assert scalar(sql("""
      SELECT has_function_privilege(
        'authenticated', 'public.sicoob_current_actor_can_manage_consolidation(uuid)', 'EXECUTE'
      )::text;
    """)) == "true"

    wrong_seller = actor_sql(MANAGER, f"""
      SELECT public.create_sicoob_order_consolidation(
        ARRAY['{ORDER1}'::uuid, '{ORDER2}'::uuid], '{OTHER_SELLER}', 'f0000000-0000-0000-0000-000000000001'
      );
    """, check=False)
    assert wrong_seller.returncode != 0 and "nesta Singular" in wrong_seller.stderr

    create_statement = f"""
      SELECT public.create_sicoob_order_consolidation(
        ARRAY['{ORDER1}'::uuid, '{ORDER2}'::uuid], '{SELLER}', '{KEY}'
      );
    """
    with ThreadPoolExecutor(max_workers=2) as pool:
        concurrent_creates = list(pool.map(lambda _: actor_sql(MANAGER, create_statement), range(2)))
    assert all(response.returncode == 0 for response in concurrent_creates), [
        response.stderr for response in concurrent_creates
    ]
    concurrent_ids = [scalar(response) for response in concurrent_creates]
    assert len(set(concurrent_ids)) == 1, concurrent_ids
    consolidation = concurrent_ids[0]
    repeated = scalar(actor_sql(MANAGER, f"""
      SELECT public.create_sicoob_order_consolidation(
        ARRAY['{ORDER1}'::uuid, '{ORDER2}'::uuid], '{SELLER}', '{KEY}'
      );
    """))
    assert consolidation == repeated
    assert scalar(sql("""
      SELECT count(*) FROM pg_constraint
      WHERE conrelid = 'public.order_consolidations'::regclass
        AND conname IN (
          'order_consolidations_singular_id_fkey',
          'order_consolidations_vendedor_id_fkey'
        )
        AND NOT convalidated;
    """)) == "0"
    orphan_reference = sql(f"""
      BEGIN;
      SET LOCAL app.sicoob_consolidation_operation = 'create';
      UPDATE public.order_consolidations
      SET vendedor_id = '99999999-9999-9999-9999-999999999999'
      WHERE id = '{consolidation}';
      ROLLBACK;
    """, check=False)
    assert orphan_reference.returncode != 0 and "foreign key constraint" in orphan_reference.stderr
    changed_retry = actor_sql(MANAGER, f"""
      SELECT public.create_sicoob_order_consolidation(
        ARRAY['{ORDER1}'::uuid], '{SELLER}', '{KEY}'
      );
    """, check=False)
    assert changed_retry.returncode != 0 and "outro usuário ou conteúdo" in changed_retry.stderr
    cross_actor_retry = actor_sql(OUTSIDER, f"""
      SELECT public.create_sicoob_order_consolidation(
        ARRAY['{ORDER1}'::uuid, '{ORDER2}'::uuid], '{SELLER}', '{KEY}'
      );
    """, check=False)
    assert cross_actor_retry.returncode != 0 and "outro usuário ou conteúdo" in cross_actor_retry.stderr
    linked = scalar(sql(f"""
      SELECT order_count || '|' || total_value || '|' ||
             (SELECT count(*) FROM public.order_consolidation_orders WHERE consolidation_id='{consolidation}')
      FROM public.order_consolidations WHERE id='{consolidation}';
    """))
    assert linked == "2|150.00|2", linked
    failed_create = actor_sql(MANAGER, f"""
      SELECT public.create_sicoob_order_consolidation(
        ARRAY['{BAD_ORDER}'::uuid], '{SELLER}', 'f2222222-2222-2222-2222-222222222222'
      );
    """, check=False)
    assert failed_create.returncode != 0 and "confirmados" in failed_create.stderr
    assert scalar(sql("SELECT count(*) FROM public.order_consolidations;")) == "1"
    result["criacao"] = "vendedor de outra Singular recusado; duas chamadas concorrentes e a repetição sequencial retornaram o mesmo lote; dois pedidos vinculados atomicamente; chave limitada ao mesmo ator e conteúdo; FKs validadas; lote inválido sem órfãos"

    sql(f"UPDATE public.postos_atendimento SET is_active=false WHERE id='{PA2}';")
    invalid_destination = actor_sql(
        MANAGER,
        f"SELECT public.allocate_sicoob_consolidation_by_order_pa('{consolidation}');",
        check=False,
    )
    assert invalid_destination.returncode != 0 and "ativos, identificados e com endereço completo" in invalid_destination.stderr
    assert scalar(sql(f"SELECT count(*) FROM public.sicoob_delivery_destinations WHERE consolidation_id='{consolidation}';")) == "2"
    sql(f"UPDATE public.postos_atendimento SET is_active=true WHERE id='{PA2}';")

    allocated = scalar(actor_sql(MANAGER, f"SELECT public.allocate_sicoob_consolidation_by_order_pa('{consolidation}');"))
    assert allocated == "2", allocated
    destinations = scalar(sql(f"""
      SELECT count(*) || '|' || sum(a.quantity)
      FROM public.sicoob_delivery_destinations d
      JOIN public.sicoob_delivery_allocations a ON a.destination_id=d.id
      WHERE d.consolidation_id='{consolidation}';
    """))
    assert destinations == "2|15", destinations
    sql(f"UPDATE public.postos_atendimento SET endereco=' ' WHERE id='{PA2}';")
    invalid_dispatch = actor_sql(
        MANAGER,
        f"SELECT public.dispatch_sicoob_order_consolidation('{consolidation}');",
        check=False,
    )
    assert invalid_dispatch.returncode != 0 and "atualize a distribuição" in invalid_dispatch.stderr
    assert scalar(sql(f"SELECT status FROM public.order_consolidations WHERE id='{consolidation}';")) == "pending_seller"
    assert scalar(sql(f"SELECT string_agg(status, ',' ORDER BY id) FROM public.sicoob_orders WHERE consolidation_id='{consolidation}';")) == "confirmed,confirmed"
    sql(f"UPDATE public.postos_atendimento SET endereco='Rua Dois atualizada' WHERE id='{PA2}';")
    stale_snapshot = actor_sql(
        MANAGER,
        f"SELECT public.dispatch_sicoob_order_consolidation('{consolidation}');",
        check=False,
    )
    assert stale_snapshot.returncode != 0 and "atualize a distribuição" in stale_snapshot.stderr
    actor_sql(MANAGER, f"SELECT public.allocate_sicoob_consolidation_by_order_pa('{consolidation}');")
    assert scalar(sql(f"""
      SELECT address_snapshot ->> 'endereco'
      FROM public.sicoob_delivery_destinations
      WHERE consolidation_id='{consolidation}' AND pa_id='{PA2}';
    """)) == "Rua Dois atualizada"
    actor_sql(MANAGER, f"SELECT public.dispatch_sicoob_order_consolidation('{consolidation}');")
    assert scalar(sql(f"SELECT string_agg(status, ',' ORDER BY id) FROM public.sicoob_orders WHERE consolidation_id='{consolidation}';")) == "logistic,logistic"
    receiver_scope = scalar(rls_actor_sql(PA_RECEIVER, f"""
      SELECT (SELECT count(*) FROM public.order_consolidations WHERE id='{consolidation}') || '|'
        || (SELECT count(*) FROM public.sicoob_delivery_destinations WHERE consolidation_id='{consolidation}') || '|'
        || (SELECT count(*) FROM public.sicoob_delivery_allocations);
    """))
    assert receiver_scope == "1|1|1", receiver_scope
    direct_change = sql(f"UPDATE public.order_consolidations SET total_value=1 WHERE id='{consolidation}';", check=False)
    assert direct_change.returncode != 0 and "fluxo transacional" in direct_change.stderr
    result["distribuicao"] = "PA inativo, endereço incompleto e fotografia desatualizada recusados sem mutação parcial; atualização refez destinos; itens distribuídos integralmente; despacho moveu lote e pedidos para logística; PA enxergou somente seu destino; escrita direta bloqueada"

    allocation1 = scalar(sql(f"""
      SELECT a.id FROM public.sicoob_delivery_allocations a
      JOIN public.sicoob_delivery_destinations d ON d.id=a.destination_id
      WHERE d.pa_id='{PA1}';
    """))
    allocation2 = scalar(sql(f"""
      SELECT a.id FROM public.sicoob_delivery_allocations a
      JOIN public.sicoob_delivery_destinations d ON d.id=a.destination_id
      WHERE d.pa_id='{PA2}';
    """))
    first_event = scalar(actor_sql(PA_RECEIVER, f"SELECT public.record_sicoob_delivery_receipt('{allocation1}', '{RECEIPT_KEY_1}', 4, 0, 0, NULL);"))
    repeated_event = scalar(actor_sql(PA_RECEIVER, f"SELECT public.record_sicoob_delivery_receipt('{allocation1}', '{RECEIPT_KEY_1}', 4, 0, 0, NULL);"))
    assert repeated_event == first_event
    assert scalar(sql(f"SELECT received_quantity || '|' || (SELECT count(*) FROM public.sicoob_delivery_receipt_events WHERE allocation_id='{allocation1}') FROM public.sicoob_delivery_allocations WHERE id='{allocation1}';")) == "4|1"
    assert scalar(sql(f"SELECT status FROM public.order_consolidations WHERE id='{consolidation}';")) == "partially_received"
    over = actor_sql(PA_RECEIVER, f"SELECT public.record_sicoob_delivery_receipt('{allocation1}', '{RECEIPT_KEY_2}', 7, 0, 0, NULL);", check=False)
    assert over.returncode != 0 and "supera" in over.stderr
    actor_sql(PA_RECEIVER, f"SELECT public.record_sicoob_delivery_receipt('{allocation1}', '{RECEIPT_KEY_2}', 6, 0, 0, NULL);")
    outside = actor_sql(OUTSIDER, f"SELECT public.record_sicoob_delivery_receipt('{allocation2}', '{RECEIPT_KEY_3}', 5, 0, 0, NULL);", check=False)
    assert outside.returncode != 0 and "fora do escopo" in outside.stderr
    event_id = scalar(actor_sql(MANAGER, f"""
      SELECT public.record_sicoob_delivery_receipt(
        '{allocation2}', '{RECEIPT_KEY_3}', 3, 2, 0, 'Duas unidades chegaram avariadas'
      );
    """))
    assert scalar(sql(f"SELECT status FROM public.order_consolidations WHERE id='{consolidation}';")) == "received_with_issues"
    assert scalar(sql(f"SELECT string_agg(status, ',' ORDER BY id) FROM public.sicoob_orders WHERE consolidation_id='{consolidation}';")) == "logistic,logistic"
    immutable = sql(f"UPDATE public.sicoob_delivery_receipt_events SET notes='alterado indevidamente' WHERE id='{event_id}';", check=False)
    assert immutable.returncode != 0 and "imutáveis" in immutable.stderr
    result["recebimento"] = "retry idempotente não duplicou quantidades; parciais acumulados por destino; excesso e ator externo recusados; divergência manteve os pedidos em logística; avaria preservada em evento imutável"

    result["resultado"] = "aprovado"
    EVIDENCE = gravar_evidencia(EVIDENCE, result, root=ROOT, origem=f"postgres descartavel em conteiner ({CONTAINER})")
    print(json.dumps(result, ensure_ascii=False))
finally:
    command(["docker", "rm", "-f", "-v", CONTAINER], check=False)
