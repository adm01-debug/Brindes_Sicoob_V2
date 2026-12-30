#!/usr/bin/env python3
"""SIC-080 — recompra herda a arte aprovada só se a especificação não mudou.

Tabelas, funções, gatilhos e policies são os do dump de produção
(`supabase/schema-baseline.sql`); a recompra é a RPC real. Os gatilhos de
`quotes` ficam de fora: não participam da herança de arte.
"""
from pathlib import Path
import json, re, subprocess, uuid
from postgres_ready import wait_for_postgres

ROOT = Path(__file__).resolve().parents[2]
CONTAINER = 'sicoob-sic080-' + uuid.uuid4().hex[:10]
BASELINE = (ROOT / 'supabase/schema-baseline.sql').read_text()
SPEC_SOURCE = (ROOT / 'src/services/quoteItemArtVersionService.ts').read_text()
SPEC_FIELDS = re.search(r'const SPEC_FIELDS =\s*"([^"]+)"', SPEC_SOURCE).group(1)
MIGRATIONS = [ROOT / 'supabase/migrations' / name for name in (
    '20261223235500_sic080_recompra_herda_arte_aprovada.sql',
    '20261226013000_sic080_heranca_de_arte_aprovada_funciona.sql',
)]
TABLES = ('profiles', 'user_roles', 'quotes', 'quote_items', 'quote_item_personalizations',
          'quote_history', 'sicoob_quote_reorder_requests', 'art_file_attachments')
FUNCTIONS = ('sicoob_actor_is_active', 'has_role', '_can_act_on_behalf_of_others', 'can_manage_quotes',
             'can_manage_quote_scope', 'enforce_user_id_owner', 'update_updated_at_column',
             'assert_quote_content_editable', 'guard_quote_item_content_write',
             'guard_quote_personalization_content_write', 'guard_quote_price_attestation',
             'set_art_attachment_version', 'review_art_attachment',
             'sicoob_assert_current_reorder_items', 'reorder_sicoob_quote_as_quote')
SELLER = '11111111-1111-4111-8111-111111111111'
OUTSIDER = '22222222-2222-4222-8222-222222222222'


def block(pattern):
    found = re.findall(pattern, BASELINE, re.M | re.S)
    assert found, f'não está no baseline: {pattern}'
    return found


def schema():
    parts = ["""
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT NULLIF(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$SELECT NULLIF(current_setting('request.jwt.claim.role',true),'')$$;
    GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
    SET check_function_bodies = false;
    """]
    parts.append(block(r'^CREATE TYPE public\.app_role AS ENUM \(.*?\n\);')[0])
    parts += [block(rf'^CREATE TABLE public\.{t} \(.*?\n\);')[0] for t in TABLES]
    parts += block(rf'^ALTER TABLE ONLY public\.(?:{"|".join(TABLES)})\n    ADD CONSTRAINT \S+ (?:PRIMARY KEY|UNIQUE) [^\n]*;')
    parts += block(r'^ALTER TABLE ONLY public\.(?:quote_items|quote_item_personalizations|art_file_attachments)\n'
                   r'    ADD CONSTRAINT \S+ FOREIGN KEY [^\n]*;')
    parts += [block(rf'^CREATE FUNCTION public\.{f}\(.*?AS (\$\w*\$).*?\1;') and
              re.search(rf'^CREATE FUNCTION public\.{f}\(.*?AS (\$\w*\$).*?\1;', BASELINE, re.M | re.S).group(0)
              for f in FUNCTIONS]
    parts += block(r'^CREATE TRIGGER [^\n]* ON public\.(?:art_file_attachments|quote_items|quote_item_personalizations) [^\n]*;')
    parts += block(r'^CREATE POLICY [^\n]*ON public\.art_file_attachments .*?;\n')
    # ACL medida em produção: a tabela de arte nasce com o GRANT padrão do Supabase.
    parts.append("""
    ALTER TABLE public.art_file_attachments ENABLE ROW LEVEL SECURITY;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.art_file_attachments TO anon, authenticated, service_role;
    GRANT SELECT ON public.quotes, public.quote_items, public.quote_item_personalizations TO authenticated;
    REVOKE ALL ON FUNCTION public.set_art_attachment_version() FROM PUBLIC;
    REVOKE ALL ON FUNCTION public.review_art_attachment(uuid,text,text) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.review_art_attachment(uuid,text,text) TO authenticated;
    """)
    return '\n'.join(parts)


def command(args, *, stdin=None, check=True):
    return subprocess.run(args, input=stdin, text=True, capture_output=True, check=check)


def sql(s, check=True):
    r = command(['docker', 'exec', '-i', CONTAINER, 'psql', '-U', 'postgres', '-XqAt', '-v', 'ON_ERROR_STOP=1'], stdin=s, check=False)
    if check and r.returncode:
        raise RuntimeError(r.stderr)
    return r


def scalar(s):
    return (sql(s).stdout.strip().splitlines() or [''])[-1]


def as_user(user, s, check=True):
    return sql(f"SET ROLE authenticated; SET request.jwt.claim.sub='{user}'; SET request.jwt.claim.role='authenticated';\n{s}", check)


def as_service(s):
    return scalar(f"SET ROLE service_role; SET request.jwt.claim.role='service_role';\n{s}")


def lit(value):
    if value is None:
        return 'NULL'
    return "'" + str(value).replace("'", "''") + "'"


def recording(**changes):
    """Gravação como o front a salva (`save_quote_atomic`)."""
    return {'technique_id': 'laser', 'technique_name': 'Laser', 'colors_count': 2, 'positions_count': 1,
            'area_cm2': 40, 'width_cm': 8, 'height_cm': 5, 'personalized_quantity': 100,
            'setup_cost': 10, 'unit_cost': 1, 'total_cost': 110, 'notes': 'logo centralizado', **changes}


def spec_of(item):
    """A gravação atual do item, lida como o front lê (`fetchSpecSnapshot`)."""
    return f"(SELECT to_jsonb(s) FROM (SELECT {SPEC_FIELDS} FROM quote_item_personalizations WHERE quote_item_id = '{item}') s)"


def send_art(quote, item, path, decision):
    """Uma versão de arte: enviada como o front envia e revisada pela RPC real."""
    art = as_user(SELLER, f"""
      INSERT INTO art_file_attachments(user_id, quote_item_id, quote_id, file_url, file_path, original_name, spec_snapshot)
      VALUES ('{SELLER}', '{item}', '{quote}', 'private://{path}', '{path}', 'a.pdf', {spec_of(item)})
      RETURNING id;""").stdout.strip().splitlines()[-1]
    if decision:
        as_user(SELLER, f"SELECT (public.review_art_attachment('{art}', '{decision}', 'ok')).status;")
    return art


def make_source(items, decision='approved'):
    """Orçamento aprovado: itens, arte enviada como o front envia e revisada pela RPC real."""
    quote = str(uuid.uuid4())
    sql(f"INSERT INTO quotes(id, seller_id, status) VALUES ('{quote}', '{SELLER}', 'draft');")
    created = []
    for position, spec in enumerate(items):
        item = str(uuid.uuid4())
        product = spec.get('product', f'produto-{position}')
        sql(f"SET request.jwt.claim.role='service_role';\n"
            f"INSERT INTO quote_items(id, quote_id, product_id, product_name, quantity, unit_price, sort_order) "
            f"VALUES ('{item}', '{quote}', '{product}', 'Caneca', 100, 10, {spec.get('sort_order', position)});")
        for p in spec.get('recordings', [recording()]):
            sql("SET request.jwt.claim.role='service_role';\n"
                f"INSERT INTO quote_item_personalizations(quote_item_id, {', '.join(p)}) "
                f"VALUES ('{item}', {', '.join(lit(v) for v in p.values())});")
        path = f'{SELLER}/{item}.pdf'
        art = send_art(quote, item, path, decision)
        created.append({'id': item, 'product': product, 'path': path, 'art': art, 'recordings': spec.get('recordings', [recording()])})
    sql(f"UPDATE quotes SET status='approved' WHERE id='{quote}';")
    return quote, created


def payload(items, override=None):
    """O que a edge `sicoob-reorder` envia: gravação reconsultada, sem área nem posições."""
    now = scalar('SELECT now();')
    valid = scalar(f"SELECT '{now}'::timestamptz + interval '5 minutes';")
    result = []
    for item in items:
        recordings = override if override is not None else [
            {k: p.get(k) for k in ('technique_id', 'colors_count', 'width_cm', 'height_cm')} for p in item['recordings']]
        result.append({
            'source_order_item_id': item['id'], 'product_id': item['product'], 'product_name': 'Caneca',
            'quantity': 100, 'unit_price': 12, 'minimum_quantity': 10, 'available_stock': 1000,
            'stock_is_reserved': False, 'source_variant_id': None,
            'catalog_checked_at': now, 'catalog_valid_until': valid,
            'personalizations': [{'technique_name': 'Laser (catálogo vigente)', 'personalized_quantity': 100,
                                  'unit_cost': 2, 'setup_cost': 10, 'total_cost': 210,
                                  'catalog_checked_at': now, **p} for p in recordings],
        })
    return json.dumps(result)


def reorder(quote, body, key=None):
    return as_service(
        "SELECT public.reorder_sicoob_quote_as_quote_with_art("
        f"'{quote}', {lit(body)}::jsonb, '{key or uuid.uuid4()}', '{SELLER}', '{'a' * 64}');")


def art_of(quote):
    return scalar(
        "SELECT coalesce(string_agg(a.status||'|'||coalesce(a.reviewed_by::text,'-')||'|'||a.version_number||'|'||a.file_path,"
        " ',' ORDER BY qi.sort_order), '') FROM art_file_attachments a JOIN quote_items qi ON qi.id=a.quote_item_id"
        f" WHERE qi.quote_id='{quote}';")


def inherited(items):
    return ','.join(f"approved|{SELLER}|1|{item['path']}" for item in items)


def status_of(art):
    return scalar(f"SELECT status||'|'||coalesce(reviewed_by::text,'-')||'|'||file_path FROM art_file_attachments WHERE id='{art}';")


checks = {}
try:
    command(['docker', 'run', '--rm', '-d', '--name', CONTAINER, '--network', 'none', '-e', 'POSTGRES_HOST_AUTH_METHOD=trust', 'postgres:16-alpine'])
    wait_for_postgres(command, CONTAINER)
    sql(schema())
    for migration in MIGRATIONS:
        body = migration.read_text()
        sql('BEGIN;\n' + body + '\nROLLBACK;')
        sql(body)
    for user in (SELLER, OUTSIDER):
        sql(f"INSERT INTO auth.users(id) VALUES ('{user}'); INSERT INTO profiles(user_id) VALUES ('{user}');")

    # Caminho feliz, dois itens: área/notes/custos e o nome da técnica não contam.
    src, items = make_source([{}, {'recordings': [recording(colors_count=1)]}])
    key = str(uuid.uuid4())
    body = payload(items)
    new = reorder(src, body, key)
    checks['arte_aprovada_herdada_com_revisor'] = art_of(new) == inherited(items)
    # O painel compara os 7 campos do snapshot com a gravação atual: a cópia não pode nascer "desatualizada".
    new_items = sql(f"SELECT id||'|'||product_id FROM quote_items WHERE quote_id='{new}' ORDER BY sort_order;").stdout.split()
    checks['copia_sem_aviso_de_especificacao_mudou'] = all(scalar(
        f"SELECT spec_snapshot = {spec_of(item)} FROM art_file_attachments WHERE quote_item_id='{item}';") == 't'
        for item, _ in (row.split('|') for row in new_items))
    checks['origem_mantem_o_que_foi_aprovado'] = scalar(
        f"SELECT count(*) FROM art_file_attachments WHERE quote_id='{src}' AND spec_snapshot->>'area_cm2'='40'"
        " AND spec_snapshot->>'technique_name'='Laser';") == '2'
    again = reorder(src, body, key)
    checks['repeticao_nao_duplica_arte'] = again == new and art_of(new) == inherited(items)

    # Recompra da recompra: a cópia vale como origem.
    sql(f"UPDATE quotes SET status='approved' WHERE id='{new}';")
    second = [{'id': row.split('|')[0], 'product': row.split('|')[1], 'path': item['path'], 'recordings': item['recordings']}
              for row, item in zip(new_items, items)]
    checks['recompra_da_recompra_herda'] = art_of(reorder(new, payload(second))) == inherited(second)

    # Arte em troca: a versão mais nova manda, mesmo com uma anterior aprovada.
    for decision in (None, 'rejected', 'revision_requested', 'approved'):
        src, items = make_source([{}])
        path = f'{SELLER}/v2-{items[0]["id"]}.pdf'
        send_art(src, items[0]['id'], path, decision)
        got = art_of(reorder(src, payload(items)))
        if decision == 'approved':
            checks['versao_mais_nova_aprovada_e_a_herdada'] = got == inherited([{'path': path}])
        else:
            checks[f'versao_mais_nova_{decision or "pendente"}_nao_herda'] = got == ''

    # Numeração da origem que não começa em 0 e tem buraco.
    src, items = make_source([{'sort_order': 3}, {'sort_order': 7}])
    checks['origem_numerada_com_buraco'] = art_of(reorder(src, payload(items))) == inherited(items)

    # Ordem trocada: a posição aponta para outro produto, então nada é herdado.
    checks['produto_diferente_na_posicao_nao_herda'] = art_of(reorder(src, payload(items[::-1]))) == ''

    # Sem gravação nos dois lados (snapshot nulo).
    src, items = make_source([{'recordings': []}])
    checks['item_sem_gravacao_herda'] = art_of(reorder(src, payload(items))) == inherited(items)

    base = {'technique_id': 'laser', 'colors_count': 2, 'width_cm': 8, 'height_cm': 5}
    src, items = make_source([{}])
    for name, override in {
        'cores': [dict(base, colors_count=4)],
        'largura': [dict(base, width_cm=9)],
        # Mesma arte, mesma posicao, posicoes e cores iguais: so a MEDIDA muda (8x5 -> 8x6).
        'medida': [dict(base, height_cm=6)],
        'tecnica': [dict(base, technique_id='silk')],
        'sem_dimensoes': [dict(base, width_cm=None, height_cm=None)],
        'gravacao_removida': [],
        'gravacao_a_mais': [base, dict(base, technique_id='silk')],
    }.items():
        checks[f'divergencia_{name}_nao_herda'] = art_of(reorder(src, payload(items, override))) == ''

    src, items = make_source([{'recordings': [recording(positions_count=2)]}])
    checks['posicoes_perdidas_nao_herda'] = art_of(reorder(src, payload(items))) == ''
    src, items = make_source([{'recordings': [recording(width_cm=None, height_cm=None)]}])
    checks['so_area_perdida_nao_herda'] = art_of(reorder(src, payload(items))) == ''

    for decision in (None, 'rejected', 'revision_requested'):
        src, items = make_source([{}], decision)
        checks[f'origem_{decision or "pendente"}_nao_herda'] = art_of(reorder(src, payload(items))) == ''

    # Chamada direta com a especificação congelada: a cópia precisa sair aprovada apesar do gatilho.
    src, items = make_source([{}])
    new = str(uuid.uuid4())
    new_item = str(uuid.uuid4())
    sql(f"INSERT INTO quotes(id, seller_id, reorder_source_quote_id) VALUES ('{new}', '{SELLER}', '{src}');")
    sql("SET request.jwt.claim.role='service_role';\n"
        f"INSERT INTO quote_items(id, quote_id, product_id, product_name, sort_order) VALUES ('{new_item}', '{new}', 'produto-0', 'Caneca', 0);")
    snapshot = scalar(f"SELECT spec_snapshot FROM art_file_attachments WHERE id='{items[0]['art']}';")
    as_service(f"SELECT public.carry_reorder_approved_art('{new}', '{new_item}', {lit(snapshot)}::jsonb);")
    checks['copia_sai_aprovada_apesar_do_gatilho'] = art_of(new) == inherited(items)
    checks['sem_origem_devolve_null'] = as_service(
        f"SELECT coalesce(public.carry_reorder_approved_art('{src}', '{items[0]['id']}')::text, 'NULL');") == 'NULL'

    # Forjar aprovação.
    src, items = make_source([{}], None)
    art, path, item = items[0]['art'], items[0]['path'], items[0]['id']
    forged = f"UPDATE art_file_attachments SET status='approved', reviewed_by='{SELLER}' WHERE id='{art}';"
    checks['dono_nao_aprova_por_update'] = as_user(SELLER, forged, check=False).returncode != 0 and status_of(art) == f'pending_review|-|{path}'
    checks['anon_sem_update'] = scalar("SELECT has_table_privilege('anon','public.art_file_attachments','UPDATE');") == 'f'
    insert = as_user(OUTSIDER, f"""
      INSERT INTO art_file_attachments(user_id, quote_item_id, file_url, file_path, original_name, status, reviewed_by, reviewed_at)
      VALUES ('{OUTSIDER}', '{item}', 'x', 'x', 'x', 'approved', '{OUTSIDER}', now()) RETURNING status||'|'||coalesce(reviewed_by::text,'-');""")
    checks['insert_aprovado_vira_pendente'] = insert.stdout.strip().endswith('pending_review|-')
    checks['terceiro_nao_revisa'] = as_user(
        OUTSIDER, f"SELECT public.review_art_attachment('{art}', 'approved');", check=False).returncode != 0
    as_user(SELLER, f"SELECT public.review_art_attachment('{art}', 'approved');")
    checks['revisao_pela_rpc_continua'] = status_of(art) == f'approved|{SELLER}|{path}'
    as_user(SELLER, f"UPDATE art_file_attachments SET file_path='outro.pdf' WHERE id='{art}';", check=False)
    checks['arquivo_aprovado_nao_troca'] = status_of(art) == f'approved|{SELLER}|{path}'
    as_user(SELLER, f"DELETE FROM art_file_attachments WHERE id='{art}';")
    checks['dono_ainda_apaga'] = status_of(art) == ''

    checks['acl_service_role_somente'] = all(scalar(
        f"SELECT has_function_privilege('service_role','public.{f}','EXECUTE')::text"
        f"||'|'||has_function_privilege('authenticated','public.{f}','EXECUTE')::text"
        f"||'|'||has_function_privilege('anon','public.{f}','EXECUTE')::text;") == 'true|false|false'
        for f in ('carry_reorder_approved_art(uuid,uuid,jsonb)',
                  'reorder_sicoob_quote_as_quote_with_art(uuid,jsonb,text,uuid,text)'))

    assert all(checks.values()), [name for name, ok in checks.items() if not ok]
    print(json.dumps({'ambiente': 'PostgreSQL 16 descartável sem rede', 'remoto_validado': False, 'cenarios': checks}, ensure_ascii=False, indent=2))
finally:
    command(['docker', 'rm', '-f', '-v', CONTAINER], check=False)
