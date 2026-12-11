#!/usr/bin/env python3
"""Prova o isolamento entre cooperativas e PAs em pedidos e verbas Sicoob (PLA-T024)."""
from pathlib import Path
import json
import subprocess
import time
import uuid
from evidencia import gravar as gravar_evidencia
from postgres_ready import wait_for_postgres

ROOT = Path(__file__).resolve().parents[2]
CONTAINER = "sicoob-rls-" + uuid.uuid4().hex[:10]
FIXTURE = ROOT / "tests/scenarios/sql/sicoob-cross-cooperative-rls-fixture.sql"
MIGRATIONS = (
    ROOT / "supabase/migrations/20260927193000_sicoob_cross_cooperative_rls.sql",
    ROOT / "supabase/migrations/20261013115605_harden_sicoob_budget_authority.sql",
)

COOP_A = "aaaaaaaa-0000-0000-0000-000000000001"
COOP_B = "bbbbbbbb-0000-0000-0000-000000000002"
PA_A = "aaaaaaaa-1000-0000-0000-000000000001"
PA_B = "bbbbbbbb-1000-0000-0000-000000000002"
MANAGER_A = "aaaaaaaa-2000-0000-0000-000000000001"
MANAGER_B = "bbbbbbbb-2000-0000-0000-000000000002"
BUYER_A = "aaaaaaaa-3000-0000-0000-000000000001"
CREATOR = "aaaaaaaa-4000-0000-0000-000000000001"
SUPERVISOR = "cccccccc-2000-0000-0000-000000000003"
ORDER_A = "aaaaaaaa-5000-0000-0000-000000000001"
ORDER_B = "bbbbbbbb-5000-0000-0000-000000000002"
APPROVAL_A = "aaaaaaaa-6000-0000-0000-000000000001"
APPROVAL_B = "bbbbbbbb-6000-0000-0000-000000000002"
SINGULAR = "dddddddd-1000-0000-0000-000000000001"
ANOTHER_A = "aaaaaaaa-4000-0000-0000-000000000002"
BUDGET_A = "aaaaaaaa-7000-0000-0000-000000000001"
BUDGET_B = "bbbbbbbb-7000-0000-0000-000000000002"
ANON = None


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


def actor_sql(actor, statement, role="authenticated", *, check=True):
    claim = (
        ""
        if actor is None
        else f"SELECT set_config('request.jwt.claim.sub','{actor}',true); "
    )
    return sql(f"BEGIN; SET LOCAL ROLE {role}; {claim}{statement}; ROLLBACK;", check=check)


def scalar(response):
    values = [line for line in response.stdout.splitlines() if line not in {"BEGIN", "SET", "ROLLBACK"}]
    if not values:
        raise RuntimeError("A consulta não retornou valor")
    return values[-1]


result = {
    "ambiente": "PostgreSQL 17 descartável, --network none; somente dados sintéticos",
    "migracoes": [str(migration.relative_to(ROOT)) for migration in MIGRATIONS],
    "producao_verificada": False,
}

try:
    command([
        "docker", "run", "--rm", "-d", "--name", CONTAINER,
        "--network", "none", "-e", "POSTGRES_HOST_AUTH_METHOD=trust", "postgres:17-alpine",
    ])
    wait_for_postgres(command, CONTAINER)
    sql(FIXTURE.read_text())
    sql("""
      CREATE TYPE public.app_role AS ENUM (
        'admin','dev','supervisor','gestor_compras','comprador_pac',
        'comprador_singular','gerente_pa','vendedor'
      );
      CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
      RETURNS boolean LANGUAGE sql STABLE
      AS $$ SELECT EXISTS (
        SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role::text
      ) $$;
      CREATE FUNCTION public.is_admin(_user_id uuid)
      RETURNS boolean LANGUAGE sql STABLE
      AS $$ SELECT public.has_role(_user_id, 'admin'::public.app_role) $$;
      CREATE TABLE public.postos_atendimento (
        id uuid PRIMARY KEY, cooperativa_id uuid NOT NULL, is_active boolean NOT NULL DEFAULT true
      );
      CREATE TABLE public.pa_budgets (
        id uuid PRIMARY KEY, pa_id uuid NOT NULL, singular_id uuid NOT NULL,
        monthly_limit numeric NOT NULL DEFAULT 0, current_spent numeric NOT NULL DEFAULT 0,
        month_year date NOT NULL DEFAULT CURRENT_DATE,
        ano integer, mes integer, verba_total numeric, limite_alcada numeric, observacoes text,
        verba_consumida numeric NOT NULL DEFAULT 0
      );
      CREATE TABLE public.cooperativa_budgets (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), cooperativa_id uuid NOT NULL,
        ano integer, mes integer, verba_total numeric, limite_alcada numeric, observacoes text,
        verba_consumida numeric NOT NULL DEFAULT 0
      );
      ALTER TABLE public.cooperativa_budgets ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.pa_budgets ENABLE ROW LEVEL SECURITY;
      CREATE POLICY legacy_budgets_global ON public.pa_budgets FOR ALL TO authenticated USING (true);
      GRANT SELECT, UPDATE ON public.pa_budgets TO authenticated;
      GRANT SELECT ON public.postos_atendimento TO authenticated;
    """)
    for migration in MIGRATIONS:
        sql(migration.read_text())
    sql(f"""
      INSERT INTO public.profiles(id,user_id,cooperativa_id,pa_id) VALUES
        ('{MANAGER_A}','{MANAGER_A}','{COOP_A}','{PA_A}'),
        ('{MANAGER_B}','{MANAGER_B}','{COOP_B}','{PA_B}'),
        ('{BUYER_A}','{BUYER_A}','{COOP_A}','{PA_A}'),
        ('{CREATOR}','{CREATOR}','{COOP_A}','{PA_A}'),
        ('{SUPERVISOR}','{SUPERVISOR}','{COOP_A}','{PA_A}');
      INSERT INTO public.user_roles VALUES
        ('{MANAGER_A}','gestor_compras'),('{MANAGER_B}','gestor_compras'),
        ('{BUYER_A}','comprador_pac'),('{SUPERVISOR}','supervisor');
      INSERT INTO public.sicoob_orders VALUES
        ('{ORDER_A}','{COOP_A}','{PA_A}','{CREATOR}'),
        ('{ORDER_B}','{COOP_B}','{PA_B}','{MANAGER_B}');
      INSERT INTO public.sicoob_order_items VALUES
        (gen_random_uuid(),'{ORDER_A}'),(gen_random_uuid(),'{ORDER_B}');
      INSERT INTO public.sicoob_order_history VALUES
        (gen_random_uuid(),'{ORDER_A}'),(gen_random_uuid(),'{ORDER_B}');
      INSERT INTO public.sicoob_order_item_logs VALUES
        (gen_random_uuid(),'{ORDER_A}'),(gen_random_uuid(),'{ORDER_B}');
      INSERT INTO public.sicoob_approval_requests(id,order_id,requester_id) VALUES
        ('{APPROVAL_A}','{ORDER_A}','{CREATOR}'),
        ('{APPROVAL_B}','{ORDER_B}','{MANAGER_B}');
      INSERT INTO public.profiles(id,user_id,cooperativa_id,pa_id) VALUES
        ('{ANOTHER_A}','{ANOTHER_A}','{COOP_A}','{PA_A}');
      INSERT INTO public.postos_atendimento (id, cooperativa_id, is_active) VALUES
        ('{PA_A}','{COOP_A}',true),('{PA_B}','{COOP_B}',true);
      INSERT INTO public.pa_budgets (id, pa_id, singular_id, monthly_limit) VALUES
        ('{BUDGET_A}','{PA_A}'::uuid,'{SINGULAR}','1000'),
        ('{BUDGET_B}','{PA_B}'::uuid,'{SINGULAR}','2000');
    """)

    assert scalar(actor_sql(MANAGER_A, "SELECT count(*) FROM public.sicoob_orders")) == "1"
    assert scalar(actor_sql(MANAGER_B, "SELECT count(*) FROM public.sicoob_orders")) == "1"
    assert scalar(actor_sql(BUYER_A, "SELECT count(*) FROM public.sicoob_orders")) == "1"
    assert scalar(actor_sql(CREATOR, "SELECT count(*) FROM public.sicoob_orders")) == "1"
    assert scalar(actor_sql(SUPERVISOR, "SELECT count(*) FROM public.sicoob_orders")) == "2"
    assert scalar(actor_sql(MANAGER_A, f"SELECT count(*) FROM public.sicoob_orders WHERE id='{ORDER_B}'")) == "0"

    for table in ("sicoob_order_items", "sicoob_order_history", "sicoob_order_item_logs"):
        assert scalar(actor_sql(MANAGER_A, f"SELECT count(*) FROM public.{table}")) == "1"
        assert scalar(actor_sql(MANAGER_A, f"SELECT count(*) FROM public.{table} WHERE order_id='{ORDER_B}'")) == "0"

    assert scalar(actor_sql(MANAGER_A, "SELECT count(*) FROM public.sicoob_approval_requests")) == "1"
    assert scalar(actor_sql(MANAGER_A, f"SELECT count(*) FROM public.sicoob_approval_requests WHERE id='{APPROVAL_B}'")) == "0"
    assert scalar(actor_sql(MANAGER_A, f"UPDATE public.sicoob_approval_requests SET status='approved' WHERE id='{APPROVAL_B}'; SELECT count(*) FROM public.sicoob_approval_requests WHERE id='{APPROVAL_B}' AND status='approved'")) == "0"
    assert scalar(actor_sql(BUYER_A, f"UPDATE public.sicoob_approval_requests SET status='approved' WHERE id='{APPROVAL_A}'; SELECT count(*) FROM public.sicoob_approval_requests WHERE id='{APPROVAL_A}' AND status='approved'")) == "0"
    assert scalar(actor_sql(SUPERVISOR, f"UPDATE public.sicoob_approval_requests SET status='approved' WHERE id='{APPROVAL_B}'; SELECT count(*) FROM public.sicoob_approval_requests WHERE id='{APPROVAL_B}' AND status='approved'")) == "1"
    assert scalar(sql(f"SELECT status FROM public.sicoob_approval_requests WHERE id='{APPROVAL_B}'")) == "pending"

    # PLA-T024 — verbas (pa_budgets): a coop A não enxerga nem altera a verba da B.
    assert scalar(actor_sql(MANAGER_A, f"SELECT count(*) FROM public.pa_budgets WHERE id='{BUDGET_B}'")) == "0"
    assert scalar(actor_sql(BUYER_A, f"SELECT count(*) FROM public.pa_budgets WHERE id='{BUDGET_B}'")) == "0"
    # Saldo e limite não são colunas graváveis por cliente: o grant exposto ao
    # papel authenticated é só de leitura (verba_consumida protegida em
    # 20261013115605). A tentativa de escrita precisa ser recusada pelo banco.
    escrita = actor_sql(
        MANAGER_A,
        f"UPDATE public.pa_budgets SET monthly_limit=99999 WHERE id='{BUDGET_B}'; SELECT 1",
        check=False,
    )
    assert escrita.returncode != 0 or "permission denied" in escrita.stderr.lower(), (
        "VULNERABILIDADE: o gestor A conseguiu escrever na verba."
    )
    assert scalar(sql(f"SELECT monthly_limit::text FROM public.pa_budgets WHERE id='{BUDGET_B}'")) in {"2000.00", "2000"}

    sql(f"UPDATE public.profiles SET is_active=false WHERE user_id='{MANAGER_A}';")
    assert scalar(actor_sql(MANAGER_A, "SELECT count(*) FROM public.sicoob_orders")) == "0"

    # Negativo de visitante: o papel anon pode nem ler pedidos, e o visitante
    # autenticado sem persona não enxerga verba alguma.
    visitante = actor_sql(ANON, "SELECT count(*) FROM public.sicoob_orders", role="anon", check=False)
    assert visitante.returncode != 0 or scalar(visitante) == "0", (
        "VULNERABILIDADE: o visitante leu pedidos."
    )
    verba_visitante = actor_sql(
        ANON, "SELECT count(*) FROM public.pa_budgets", role="anon", check=False
    )
    assert verba_visitante.returncode != 0 or scalar(verba_visitante) == "0", (
        "VULNERABILIDADE: o visitante leu verbas."
    )
    assert scalar(actor_sql(None, "SELECT count(*) FROM public.pa_budgets")) == "0"

    assert scalar(sql("SELECT has_function_privilege('anon','public.sicoob_current_actor_can_read_order(uuid)','EXECUTE')::text")) == "false"
    assert scalar(sql("SELECT has_function_privilege('authenticated','public.sicoob_current_actor_can_read_order(uuid)','EXECUTE')::text")) == "true"
    assert scalar(sql("SELECT has_function_privilege('authenticated','public.sicoob_actor_can_manage_fulfillment(uuid,uuid)','EXECUTE')::text")) == "false"
    assert scalar(sql("SELECT has_function_privilege('authenticated','public.sicoob_actor_can_approve(uuid,uuid,boolean)','EXECUTE')::text")) == "false"
    assert scalar(sql("SELECT has_function_privilege('authenticated','public.sicoob_current_actor_can_approve_order(uuid,boolean)','EXECUTE')::text")) == "true"
    assert scalar(sql("SELECT count(*) FROM pg_policies WHERE schemaname='public' AND tablename IN ('sicoob_orders','sicoob_order_items','sicoob_order_history','sicoob_order_item_logs','sicoob_approval_requests') AND cmd='SELECT'")) == "5"
    result["cenario_s20"] = "gestores e comprador PA viram apenas o próprio escopo; UUID alheio, itens, histórico, logs, aprovação cruzada e verba de outra cooperativa retornaram zero; perfil inativo perdeu acesso; supervisor manteve escopo global explícito; visitante e usuário sem persona não leem pedidos nem verbas"
    result["resultado"] = "aprovado"
    # Esta simulação roda contra o PostgreSQL DESCARTÁVEL do contêiner acima.
    # Antes, ao gravar, ela copiava de volta do arquivo anterior os campos
    # `producao_verificada`, `projeto_canonico`, `postgres_remoto` e
    # `aplicacao_remota` — e a evidência passava a afirmar, ao lado do
    # `resultado` de hoje, que a produção foi verificada nesta execução. Não
    # foi. `evidencia.gravar` não herda nada para a raiz, estampa procedência
    # (sha, data, origem) e preserva a afirmação antiga, datada, em
    # `verificacao_anterior`.
    evidence = ROOT / "docs/execucao/evidencias/rls-cruzada-sicoob.json"
    final = gravar_evidencia(
        evidence,
        result,
        root=ROOT,
        origem=f"postgres descartavel em conteiner ({CONTAINER})",
    )
    print(json.dumps(final, ensure_ascii=False))
finally:
    command(["docker", "rm", "-f", "-v", CONTAINER], check=False)
