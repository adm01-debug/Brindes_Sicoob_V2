#!/usr/bin/env python3
"""SIC-080 — recompra herda arte aprovada só se a especificação não mudou."""
from pathlib import Path
import json, subprocess, uuid
from postgres_ready import wait_for_postgres
ROOT = Path(__file__).resolve().parents[2]
CONTAINER = 'sicoob-sic080-' + uuid.uuid4().hex[:10]
MIGRATION = ROOT / 'supabase/migrations/20261223235500_sic080_recompra_herda_arte_aprovada.sql'
ACTOR = '11111111-1111-4111-8111-111111111111'
SRC = '33333333-3333-4333-8333-333333333301'
SRC_ITEM = '44444444-4444-4444-8444-444444444401'


def command(args, *, stdin=None, check=True):
    return subprocess.run(args, input=stdin, text=True, capture_output=True, check=check)


def sql(s, check=True):
    r = command(['docker', 'exec', '-i', CONTAINER, 'psql', '-U', 'postgres', '-XqAt', '-v', 'ON_ERROR_STOP=1'], stdin=s, check=False)
    if check and r.returncode:
        raise RuntimeError(r.stderr)
    return r


def scalar(s):
    return sql(s).stdout.strip()


checks = {}
try:
    command(['docker', 'run', '--rm', '-d', '--name', CONTAINER, '--network', 'none', '-e', 'POSTGRES_HOST_AUTH_METHOD=trust', 'postgres:16-alpine'])
    wait_for_postgres(command, CONTAINER)
    sql("""
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT NULLIF(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    CREATE TABLE quotes(
      id uuid PRIMARY KEY, reorder_source_quote_id uuid, status text, notes text,
      created_at timestamptz DEFAULT now());
    CREATE TABLE quote_items(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quote_id uuid, sort_order integer,
      product_id uuid, quantity integer);
    CREATE TABLE quote_item_personalizations(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quote_item_id uuid,
      technique_id uuid, colors_count integer, width_cm numeric, height_cm numeric,
      created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
    -- Espelho das colunas que a migration toca em art_file_attachments
    -- (20261212230000_plb18_art_item_version_approval.sql).
    CREATE TABLE art_file_attachments(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, mockup_id uuid,
      quote_id uuid, quote_item_id uuid, file_url text, file_path text,
      original_name text, mime_type text, file_size_bytes bigint, file_extension text,
      notes text, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(),
      version_number integer NOT NULL DEFAULT 1, spec_snapshot jsonb,
      status text NOT NULL DEFAULT 'pending_review', reviewed_by uuid,
      reviewer_notes text, reviewed_at timestamptz);
    CREATE TABLE quote_history(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), quote_id uuid,
      user_id uuid, action text, description text, metadata jsonb);
    -- O corpo real da recompra nao e reproduzido aqui: o objetivo e provar a
    -- regra de heranca da arte, nao a recompra (que ja tem harness proprio em
    -- simular-recompra-*.py). Este stub devolve um orcamento novo e o historico
    -- que o wrapper consulta.
    CREATE FUNCTION public.reorder_sicoob_quote_as_quote(
      p_quote_id uuid, p_items jsonb, p_idempotency_key text, p_actor_id uuid, p_request_hash text)
    RETURNS uuid LANGUAGE plpgsql AS $$
    DECLARE v_quote_id uuid;
    BEGIN
      INSERT INTO quotes(id, reorder_source_quote_id, status)
      VALUES (gen_random_uuid(), p_quote_id, 'draft') RETURNING id INTO v_quote_id;
      INSERT INTO quote_items(id, quote_id, sort_order, product_id, quantity)
      SELECT gen_random_uuid(), v_quote_id, (item ->> 'sort_order')::integer,
             (item ->> 'product_id')::uuid, (item ->> 'quantity')::integer
        FROM jsonb_array_elements(p_items) item;
      -- A recompra real grava a personalizacao reconsultada no item novo; o
      -- stub faz o mesmo para que a comparacao de especificacao tenha dado real.
      INSERT INTO quote_item_personalizations(quote_item_id, technique_id, colors_count, width_cm, height_cm)
      SELECT qi.id, (item -> 'personalization' ->> 'technique_id')::uuid,
             (item -> 'personalization' ->> 'colors_count')::integer,
             (item -> 'personalization' ->> 'width_cm')::numeric,
             (item -> 'personalization' ->> 'height_cm')::numeric
        FROM jsonb_array_elements(p_items) item
        JOIN quote_items qi ON qi.quote_id = v_quote_id
                           AND qi.sort_order = (item ->> 'sort_order')::integer
       WHERE item -> 'personalization' IS NOT NULL;
      INSERT INTO quote_history(quote_id, user_id, action, description)
      VALUES (v_quote_id, p_actor_id, 'created', 'Recompra criada com nova consulta ao catálogo.');
      RETURN v_quote_id;
    END $$;
    """)
    migration = MIGRATION.read_text()
    sql('BEGIN;\n' + migration + '\nROLLBACK;')
    sql(migration)

    PRODUCT = '55555555-5555-4555-8555-555555555551'
    TECH = '66666666-6666-4666-8666-666666666661'
    SPEC = json.dumps({"technique_id": TECH, "colors_count": 2, "width_cm": 8, "height_cm": 5})
    sql(f"""
    INSERT INTO quotes(id, status) VALUES ('{SRC}', 'approved');
    INSERT INTO quote_items(id, quote_id, sort_order, product_id, quantity)
      VALUES ('{SRC_ITEM}', '{SRC}', 1, '{PRODUCT}', 100);
    INSERT INTO art_file_attachments(user_id, quote_id, quote_item_id, file_url, file_path,
      original_name, version_number, spec_snapshot, status, reviewed_by, reviewed_at)
    VALUES ('{ACTOR}', '{SRC}', '{SRC_ITEM}', 'https://x/a.pdf', 'u/a.pdf', 'a.pdf',
      1, '{SPEC}', 'approved', '{ACTOR}', now());
    """)
    SPEC_OBJ = json.loads(SPEC)
    PERSONALIZATION = {k: SPEC_OBJ[k] for k in ("technique_id", "colors_count", "width_cm", "height_cm")}
    items = json.dumps([{"sort_order": 1, "product_id": PRODUCT, "quantity": 100,
                         "personalization": PERSONALIZATION}])

    def reorder_with(personalization):
        payload = json.dumps([{"sort_order": 1, "product_id": PRODUCT, "quantity": 100,
                               "personalization": personalization}])
        return scalar(
            "SELECT public.reorder_sicoob_quote_as_quote_with_art("
            f"'{SRC}', '{payload}'::jsonb, '{uuid.uuid4()}', '{ACTOR}', 'hash');"
        ).strip()

    def reorder():
        return scalar(
            "SELECT public.reorder_sicoob_quote_as_quote_with_art("
            f"'{SRC}', '{items}'::jsonb, '{uuid.uuid4()}', '{ACTOR}', 'hash');"
        ).strip()

    def art_of(quote_id):
        return scalar(
            "SELECT coalesce(string_agg(status || ':' || coalesce(reviewed_by::text,'-') || ':' || version_number, ', '), '')"
            f" FROM art_file_attachments WHERE quote_id = '{quote_id}';"
        )

    q1 = reorder()
    checks['arte_aprovada_herdada'] = q1 != '' and art_of(q1) == f'approved:{ACTOR}:1'
    checks['especificacao_congelada_copiada'] = scalar(
        f"SELECT (spec_snapshot = '{SPEC}'::jsonb)::text FROM art_file_attachments WHERE quote_id = '{q1}';") == 'true'

    # Especificação divergente: o item novo tem outra técnica -> não herda.
    # O item precisa casar com o sort_order da origem (1) para o teste chegar
    # na comparação de especificação em vez de sair por "origem não encontrada".
    sql(f"DELETE FROM quote_items WHERE quote_id='{q1}';" + f"""
    INSERT INTO quote_items(id, quote_id, sort_order, product_id, quantity)
      VALUES (gen_random_uuid(), '{q1}', 1, '{PRODUCT}', 100);
    """)
    new_item = scalar(f"SELECT id FROM quote_items WHERE quote_id='{q1}' AND sort_order=1;")
    changed_spec = json.dumps({"technique_id": TECH, "colors_count": 4, "width_cm": 8, "height_cm": 5})
    result = scalar(
        "SELECT coalesce(public.carry_reorder_approved_art("
        f"'{q1}', '{new_item}', '{changed_spec}'::jsonb)::text, 'NULL');").strip()
    checks['especificacao_divergente_nao_herda'] = result == 'NULL'
    checks['sem_arte_para_item_divergente'] = scalar(
        f"SELECT count(*) FROM art_file_attachments WHERE quote_item_id = '{new_item}';") == '0'

    # Recompra ponta a ponta com cor diferente da aprovada -> o orçamento novo
    # nasce sem arte (guard alcançado pela especificação gravada no item).
    divergent = dict(PERSONALIZATION, colors_count=4)
    q3 = reorder_with(divergent)
    checks['recompra_divergente_nao_herda_arte'] = q3 != '' and art_of(q3) == ''

    # Origem sem arte aprovada (só pendente) -> não herda nada.
    sql(f"UPDATE art_file_attachments SET status='pending_review' WHERE quote_id='{SRC}';")
    q2 = reorder()
    checks['origem_sem_aprovada_nao_herda'] = q2 != '' and art_of(q2) == ''

    # Origem sem recompra (não é recompra) -> função devolve NULL sem estourar.
    plain = '77777777-7777-4777-8777-777777777771'
    sql(f"INSERT INTO quotes(id, status) VALUES ('{plain}', 'draft');")
    sql(f"INSERT INTO quote_items(id, quote_id, sort_order, product_id, quantity) VALUES (gen_random_uuid(), '{plain}', 1, '{PRODUCT}', 1);")
    plain_item = scalar(f"SELECT id FROM quote_items WHERE quote_id='{plain}';")
    checks['sem_origem_devolve_null'] = scalar(
        "SELECT coalesce(public.carry_reorder_approved_art("
        f"'{plain}', '{plain_item}', NULL)::text, 'NULL');").strip() == 'NULL'

    checks['acl_service_role_somente'] = scalar(
        "SELECT has_function_privilege('service_role','public.carry_reorder_approved_art(uuid,uuid,jsonb)','EXECUTE')::text"
        "||'|'||has_function_privilege('authenticated','public.carry_reorder_approved_art(uuid,uuid,jsonb)','EXECUTE')::text"
        "||'|'||has_function_privilege('anon','public.carry_reorder_approved_art(uuid,uuid,jsonb)','EXECUTE')::text;") == 'true|false|false'

    assert all(checks.values()), checks
    print(json.dumps({'ambiente': 'PostgreSQL 16 descartável sem rede', 'remoto_validado': False, 'cenarios': checks}, ensure_ascii=False, indent=2))
finally:
    command(['docker', 'rm', '-f', '-v', CONTAINER], check=False)