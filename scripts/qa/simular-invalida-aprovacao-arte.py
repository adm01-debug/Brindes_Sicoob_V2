#!/usr/bin/env python3
"""SIC-070 — a aprovação da arte não sobrevive a uma mudança no item.

Roda em Postgres descartável as funções vigentes (`save_quote_atomic`,
`mutate_sicoob_order_item`, criação/decisão/revisão da arte e o gate de produção),
extraídas das migrations, mais a migration da SIC-070 aplicada duas vezes. As
tabelas são reduzidas às colunas usadas; helpers de permissão são stubs; os
guards de preço/conteúdo do orçamento não são reproduzidos.
"""
from pathlib import Path
import json, re, subprocess, uuid
from postgres_ready import wait_for_postgres

ROOT = Path(__file__).resolve().parents[2]
MIGRATIONS = ROOT / 'supabase/migrations'
MIGRATION = MIGRATIONS / '20261226130000_sic070_invalida_aprovacao_da_arte.sql'
CONTAINER = 'sicoob-sic070-' + uuid.uuid4().hex[:10]
SELLER = '00000000-0000-0000-0000-0000000000a1'
BOSS = '00000000-0000-0000-0000-0000000000b2'

FUNCTIONS = {
    'save_quote_atomic': '20261219020000_plb13_campanha_volta_ao_salvamento_atomico.sql',
    'create_sicoob_order_artwork_version': '20261213170000_plb18_arte_por_item.sql',
    'protect_sicoob_order_artwork_version': '20261213170000_plb18_arte_por_item.sql',
    'require_sicoob_artwork_before_production': '20261213170000_plb18_arte_por_item.sql',
    'freeze_sicoob_order_while_approval_pending': '20260922161000_repair_sicoob_approval_policy_snapshot.sql',
    'mutate_sicoob_order_item': '20260922224600_mutate_sicoob_order_items_atomic.sql',
    'review_art_attachment': '20261212230000_plb18_art_item_version_approval.sql',
    'set_art_attachment_version': '20261212230000_plb18_art_item_version_approval.sql',
    'decide_sicoob_order_artwork': '20261211120000_plb19_competencia_marca.sql',
}


def function_sql(name, migration):
    source = (MIGRATIONS / migration).read_text()
    match = re.search(
        r'CREATE (?:OR REPLACE )?FUNCTION public\.%s\s*\(.*?AS\s+(\$\w*\$).*?\1[^;]*;' % name,
        source, re.S | re.I)
    return match.group(0)


def command(args, *, stdin=None, check=True):
    return subprocess.run(args, input=stdin, text=True, capture_output=True, check=check)


def sql(s, check=True):
    r = command(['docker', 'exec', '-i', CONTAINER, 'psql', '-U', 'postgres', '-XqAt', '-v', 'ON_ERROR_STOP=1'],
                stdin=s, check=False)
    if check and r.returncode:
        raise RuntimeError(r.stderr)
    return r


def scalar(s):
    return sql(s).stdout.strip()


def as_seller(s, check=True):
    return sql(f"SET ROLE authenticated; SET test.uid='{SELLER}'; SET test.role='authenticated';\n{s}", check=check)


checks = {}


def expect(label, ok, detail=''):
    checks[label] = bool(ok)
    print(('ok    ' if ok else 'FALHA ') + label + (f'  [{detail}]' if detail and not ok else ''))


SCHEMA = f"""
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
CREATE SCHEMA auth; CREATE SCHEMA storage;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT jsonb_build_object('role', current_setting('test.role', true)) $$;
GRANT USAGE ON SCHEMA auth, storage TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;
INSERT INTO auth.users VALUES ('{SELLER}'), ('{BOSS}');

CREATE TABLE quotes(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), client_id text, client_name text, client_email text,
  client_phone text, client_company text, seller_id uuid, organization_id uuid, status text DEFAULT 'draft',
  subtotal numeric, discount_percent numeric, discount_amount numeric, total numeric, total_cost numeric,
  negotiation_markup_percent numeric, payment_terms text, delivery_time text, shipping_type text, shipping_cost numeric,
  notes text, internal_notes text, valid_until timestamptz, taxes_included text[], taxes_pending text[],
  campaign_id uuid, row_version int NOT NULL DEFAULT 1, is_latest_version boolean NOT NULL DEFAULT true,
  updated_at timestamptz);
CREATE TABLE quote_items(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id uuid NOT NULL REFERENCES quotes(id) ON DELETE CASCADE, product_id text, product_name text NOT NULL,
  product_sku text, product_image_url text, quantity integer NOT NULL, unit_price numeric NOT NULL, unit_cost numeric,
  subtotal numeric, color_name text, color_hex text, notes text, sort_order integer, kit_group_id text, kit_name text,
  size_code text, gender text, source_variant_id text, source_variant_sku text, price_confirmed_at timestamptz,
  catalog_checked_at timestamptz, catalog_available_stock integer, catalog_minimum_quantity integer,
  catalog_valid_until timestamptz, catalog_stock_is_reserved boolean, historical_unit_price numeric,
  price_changed boolean);
CREATE TABLE quote_item_personalizations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_item_id uuid NOT NULL REFERENCES quote_items(id) ON DELETE CASCADE, technique_id text, technique_name text,
  colors_count integer, positions_count integer, area_cm2 numeric, width_cm numeric, height_cm numeric,
  personalized_quantity integer, setup_cost numeric, unit_cost numeric, total_cost numeric, notes text);
CREATE TABLE art_file_attachments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, mockup_id uuid,
  quote_id uuid, quote_item_id uuid REFERENCES quote_items(id) ON DELETE CASCADE, file_url text NOT NULL,
  file_path text NOT NULL, original_name text NOT NULL, notes text, updated_at timestamptz DEFAULT now(),
  version_number integer NOT NULL DEFAULT 1, spec_snapshot jsonb, status text NOT NULL DEFAULT 'pending_review',
  reviewed_by uuid REFERENCES auth.users(id), reviewer_notes text, reviewed_at timestamptz,
  CONSTRAINT art_file_attachments_status_check
    CHECK (status IN ('pending_review', 'approved', 'rejected', 'revision_requested')));
ALTER TABLE art_file_attachments ENABLE ROW LEVEL SECURITY;
CREATE POLICY sel ON art_file_attachments FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY ins ON art_file_attachments FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY upd ON art_file_attachments FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY del ON art_file_attachments FOR DELETE USING (auth.uid() = user_id);
CREATE TABLE storage.objects(bucket_id text, name text, body text, PRIMARY KEY (bucket_id, name));
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_files ON storage.objects
  USING (bucket_id = 'mockup-art-files' AND split_part(name, '/', 1) = auth.uid()::text)
  WITH CHECK (bucket_id = 'mockup-art-files' AND split_part(name, '/', 1) = auth.uid()::text);
GRANT SELECT, INSERT, UPDATE, DELETE ON quotes, quote_items, quote_item_personalizations, art_file_attachments,
  storage.objects TO authenticated, service_role;

CREATE FUNCTION can_manage_quotes(uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
CREATE FUNCTION can_view_all_sales() RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
CREATE FUNCTION get_user_org_ids(uuid) RETURNS SETOF uuid LANGUAGE sql AS $$ SELECT NULL::uuid WHERE false $$;
CREATE FUNCTION quote_tax_list(jsonb, text) RETURNS text[] LANGUAGE sql AS $$ SELECT '{{}}'::text[] $$;
CREATE FUNCTION append_quote_history_note(uuid, text, text, text DEFAULT NULL, text DEFAULT NULL, text DEFAULT NULL,
  jsonb DEFAULT NULL) RETURNS void LANGUAGE sql AS $$ SELECT $$;

CREATE TABLE sicoob_orders(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), status text NOT NULL DEFAULT 'draft',
  created_by uuid, cooperative_id uuid, pa_id uuid, source_quote_id uuid, is_pilot_order boolean DEFAULT false,
  merchandise_amount numeric, personalization_amount numeric, negotiation_markup_amount numeric,
  commercial_subtotal_amount numeric, discount_amount numeric, shipping_amount numeric, pricing_formula_version text,
  total_amount numeric, updated_at timestamptz);
CREATE TABLE sicoob_order_items(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES sicoob_orders(id) ON DELETE CASCADE, product_id uuid, product_name text,
  quantity integer, unit_price numeric, total_price numeric, product_sku text, color_name text, color_hex text,
  variant_id uuid, size_code text, personalization_snapshot jsonb, line_total_amount numeric);
CREATE TABLE user_roles(user_id uuid, role text);
CREATE TABLE generated_mockups(id uuid PRIMARY KEY);
"""

ORDER_ARTWORK = re.search(
    r'CREATE TABLE IF NOT EXISTS public\.sicoob_order_artwork_versions \(.*?\n\);',
    (MIGRATIONS / '20260912180000_sicoob_finance_artwork.sql').read_text(), re.S).group(0) + """
ALTER TABLE sicoob_order_artwork_versions
  ADD COLUMN sicoob_order_item_id uuid REFERENCES sicoob_order_items(id) ON DELETE RESTRICT,
  ADD COLUMN personalization_snapshot jsonb,
  ADD COLUMN mockup_id uuid REFERENCES generated_mockups(id);
CREATE UNIQUE INDEX ux_sicoob_order_artwork_latest_scope
  ON sicoob_order_artwork_versions (order_id, COALESCE(sicoob_order_item_id, order_id)) WHERE is_latest;
CREATE FUNCTION sicoob_actor_can_manage_fulfillment(uuid, uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
CREATE FUNCTION assert_sicoob_brand_actor(uuid, uuid) RETURNS void LANGUAGE sql AS $$ SELECT $$;
"""

TRIGGERS = """
CREATE TRIGGER trg_art_attachment_version BEFORE INSERT ON art_file_attachments
  FOR EACH ROW EXECUTE FUNCTION set_art_attachment_version();
CREATE TRIGGER tr_protect_sicoob_order_artwork_version BEFORE UPDATE OR DELETE ON sicoob_order_artwork_versions
  FOR EACH ROW EXECUTE FUNCTION protect_sicoob_order_artwork_version();
CREATE TRIGGER tr_require_sicoob_artwork_before_production BEFORE UPDATE OF status ON sicoob_orders
  FOR EACH ROW EXECUTE FUNCTION require_sicoob_artwork_before_production();
CREATE TRIGGER tr_freeze_sicoob_order_items_pending_approval BEFORE INSERT OR DELETE OR UPDATE ON sicoob_order_items
  FOR EACH ROW EXECUTE FUNCTION freeze_sicoob_order_while_approval_pending();
"""

PERSONALIZATION = {'technique_id': 'laser', 'technique_name': 'Laser', 'colors_count': 1, 'positions_count': 1,
                   'area_cm2': 12.5, 'width_cm': 5, 'height_cm': 2.5, 'setup_cost': 10, 'unit_cost': 1}
SPEC = json.dumps({k: PERSONALIZATION[k] for k in (
    'technique_id', 'technique_name', 'colors_count', 'positions_count', 'area_cm2', 'width_cm', 'height_cm')})


def quote_scenarios():
    def item(name):
        return {'product_id': 'p-' + name, 'product_name': name, 'quantity': 10, 'unit_price': 5,
                'color_name': 'Verde', 'color_hex': '#0f0', 'personalizations': [dict(PERSONALIZATION)]}

    items = [item('caneta'), item('mochila')]

    def save(qid=None):
        q = f"'{qid}'" if qid else 'NULL'
        version = f"(SELECT row_version FROM quotes WHERE id='{qid}')" if qid else 'NULL'
        return as_seller(f"SELECT save_quote_atomic('{{}}'::jsonb, $j${json.dumps(items)}$j$::jsonb, {q}, {version})->>'id';").stdout.strip()

    quote_id = save()
    for entry, item_id in zip(items, scalar(
            f"SELECT string_agg(id::text, ',' ORDER BY sort_order) FROM quote_items WHERE quote_id='{quote_id}';").split(',')):
        entry['id'] = item_id
    first, other = items[0]['id'], items[1]['id']

    def upload(item_id, path=None):
        path = path or f'{SELLER}/{uuid.uuid4()}.pdf'
        return as_seller(
            "INSERT INTO art_file_attachments(user_id, quote_item_id, file_url, file_path, original_name, spec_snapshot) "
            f"VALUES ('{SELLER}', '{item_id}', 'u', '{path}', 'a.pdf', $j${SPEC}$j$) RETURNING id;").stdout.strip()

    def review(art, decision='approved'):
        return as_seller(f"SELECT status FROM review_art_attachment('{art}', '{decision}');", check=False)

    def state(art):
        return scalar(f"SELECT status || ':' || (invalidated_at IS NOT NULL)::text FROM art_file_attachments WHERE id='{art}';")

    def reset():
        items[0].update(quantity=10, unit_price=5, color_name='Verde', color_hex='#0f0',
                        personalizations=[dict(PERSONALIZATION)])
        save(quote_id)

    def decided(decision='approved'):
        reset()
        art = upload(first)
        review(art, decision)
        return art

    untouched = upload(other)
    review(untouched)
    art = decided()
    save(quote_id)
    expect('salvar sem mudar nada mantém a aprovação', state(art) == 'approved:false', state(art))
    items[0]['unit_price'] = 7
    save(quote_id)
    expect('mudar só o preço mantém a aprovação', state(art) == 'approved:false', state(art))

    changes = {
        'quantidade': lambda: items[0].update(quantity=50),
        'cor': lambda: items[0].update(color_name='Azul', color_hex='#00f'),
        'técnica': lambda: items[0]['personalizations'][0].update(technique_id='silk', technique_name='Silk'),
        'dimensão': lambda: items[0]['personalizations'][0].update(width_cm=8),
        'segunda técnica': lambda: items[0]['personalizations'].append(dict(PERSONALIZATION, technique_id='silk')),
        'personalização removida': lambda: items[0].update(personalizations=[]),
    }
    for label, change in changes.items():
        art = decided()
        change()
        save(quote_id)
        expect(f'mudar {label} invalida a arte do item', state(art) == 'invalidated:true', state(art))
        r = review(art)
        expect(f'mudar {label}: versão invalidada não é reaprovada', 'invalidada' in r.stderr, r.stdout or r.stderr)
    expect('a arte do outro item continua aprovada', state(untouched) == 'approved:false', state(untouched))

    for decision in ('rejected', 'revision_requested'):
        art = decided(decision)
        save(quote_id)
        r = review(art)
        expect(f'{decision} sem mudança no item ainda pode ser aprovada', r.stdout.strip() == 'approved', r.stderr)
        for label in ('quantidade', 'técnica'):
            art = decided(decision)
            changes[label]()
            save(quote_id)
            r = review(art)
            expect(f'{decision} não é aprovada depois de mudar {label}',
                   'invalidada' in r.stderr and state(art) == f'{decision}:true', f'{r.stdout}{state(art)}')

    art = decided()
    items[0]['quantity'] = 99
    save(quote_id)
    r = as_seller(f"UPDATE art_file_attachments SET status='approved' WHERE id='{art}';", check=False)
    expect('dono não reaprova por UPDATE direto', 'fluxo de aprova' in r.stderr, r.stderr or 'aceito')
    r = as_seller(f"UPDATE art_file_attachments SET notes='obs' WHERE id='{art}';", check=False)
    expect('dono ainda edita a observação do arquivo', r.returncode == 0, r.stderr)
    fresh = upload(first)
    expect('nova versão pode ser aprovada', review(fresh).stdout.strip() == 'approved')
    items[0]['personalizations'] = [dict(PERSONALIZATION, colors_count=3)]
    save(quote_id)
    stale = upload(first)
    expect('aprovar arte com especificação velha é recusado', 'mudou desde o envio' in review(stale).stderr)

    # Histórico e prova
    approved, rejected = decided(), None
    rejected = upload(first)
    review(rejected, 'rejected')
    pending = upload(first)
    for label, target in (('aprovada', approved), ('rejeitada', rejected)):
        r = as_seller(f"DELETE FROM art_file_attachments WHERE id='{target}';", check=False)
        expect(f'dono não apaga versão {label}', 'não pode ser excluída' in r.stderr, r.stderr or 'apagou')
    for column, value in (('version_number', '99'), ('original_name', "'outro.pdf'"),
                          ('mockup_id', 'gen_random_uuid()'), ('quote_id', 'gen_random_uuid()')):
        r = as_seller(f"UPDATE art_file_attachments SET {column}={value} WHERE id='{approved}';", check=False)
        expect(f'dono não altera {column} de prova decidida', 'fluxo de aprova' in r.stderr, r.stderr or 'aceito')
    r = as_seller(f"UPDATE art_file_attachments SET original_name='outro.pdf' WHERE id='{pending}';", check=False)
    expect('dono ainda renomeia versão pendente', r.returncode == 0, r.stderr)
    r = as_seller(f"DELETE FROM art_file_attachments WHERE id='{pending}';", check=False)
    expect('dono ainda apaga versão pendente', r.returncode == 0, r.stderr)
    loose = as_seller(
        f"INSERT INTO art_file_attachments(user_id, file_url, file_path, original_name, status) "
        f"VALUES ('{SELLER}', 'u', '{SELLER}/solto.pdf', 's.pdf', 'approved') RETURNING id;").stdout.strip()
    r = as_seller(f"DELETE FROM art_file_attachments WHERE id='{loose}';", check=False)
    expect('anexo de mockup (sem item) continua excluível', r.returncode == 0, r.stderr)

    proof = f'{SELLER}/prova.pdf'
    free = f'{SELLER}/mockup-layouts/livre.jpg'
    reset()
    review(upload(first, proof))
    as_seller(f"INSERT INTO storage.objects VALUES ('mockup-art-files', '{proof}', 'v1'), ('mockup-art-files', '{free}', 'v1');")
    as_seller(f"UPDATE storage.objects SET body='trocado' WHERE name='{proof}';", check=False)
    as_seller(f"DELETE FROM storage.objects WHERE name='{proof}';", check=False)
    body = scalar(f"SELECT coalesce((SELECT body FROM storage.objects WHERE name='{proof}'), 'apagado');")
    expect('arquivo de versão de item não é sobrescrito nem apagado', body == 'v1', body)
    r = as_seller(f"UPDATE storage.objects SET name='{proof}' WHERE name='{free}';", check=False)
    expect('não dá para mover outro arquivo sobre a prova', r.returncode != 0, 'moveu')
    as_seller(f"UPDATE storage.objects SET body='v2' WHERE name='{free}';")
    as_seller(f"DELETE FROM storage.objects WHERE name='{free}' AND body='v2';")
    expect('arquivo sem versão de item segue editável e excluível',
           scalar(f"SELECT count(*) FROM storage.objects WHERE name='{free}';") == '0')

    # Linha de outro usuário apontando para o arquivo não o trava para o dono.
    foreign = f'{SELLER}/mockup-layouts/alheio.jpg'
    as_seller(f"INSERT INTO storage.objects VALUES ('mockup-art-files', '{foreign}', 'v1');")
    sql(f"SET ROLE authenticated; SET test.uid='{BOSS}'; INSERT INTO art_file_attachments(user_id, quote_item_id, "
        f"file_url, file_path, original_name) VALUES ('{BOSS}', '{first}', 'u', '{foreign}', 'x.pdf');")
    as_seller(f"UPDATE storage.objects SET body='v2' WHERE name='{foreign}';", check=False)
    body = scalar(f"SELECT body FROM storage.objects WHERE name='{foreign}';")
    expect('versão de outro usuário não trava a edição do arquivo do dono', body == 'v2', body)
    as_seller(f"DELETE FROM storage.objects WHERE name='{foreign}';", check=False)
    expect('versão de outro usuário não trava a exclusão do arquivo do dono',
           scalar(f"SELECT count(*) FROM storage.objects WHERE name='{foreign}';") == '0')

    # Caminho do envio real (secure-upload): trava mesmo que alguma policy libere a escrita.
    scanned = 'verified/mockup-art/prova.pdf'
    sql(f"INSERT INTO storage.objects VALUES ('mockup-art-files', '{scanned}', 'v1'); CREATE POLICY open_verified "
        "ON storage.objects USING (name LIKE 'verified/%') WITH CHECK (name LIKE 'verified/%');")
    upload(first, scanned)
    as_seller(f"UPDATE storage.objects SET body='trocado' WHERE name='{scanned}';", check=False)
    as_seller(f"DELETE FROM storage.objects WHERE name='{scanned}';", check=False)
    body = scalar(f"SELECT coalesce((SELECT body FROM storage.objects WHERE name='{scanned}'), 'apagado');")
    expect('prova em verified/ (secure-upload) não é sobrescrita nem apagada', body == 'v1', body)
    sql("DROP POLICY open_verified ON storage.objects;")

    # Remover o item pela tela (RPC como o vendedor) ainda leva a arte junto.
    removed = items.pop(0)
    save(quote_id)
    expect('remover o item apaga em cascata as versões decididas',
           scalar(f"SELECT count(*) FROM art_file_attachments WHERE quote_item_id='{removed['id']}';") == '0')


def order_scenarios():
    def new_order():
        order, one, two = str(uuid.uuid4()), str(uuid.uuid4()), str(uuid.uuid4())
        sql(f"""INSERT INTO sicoob_orders(id, created_by) VALUES ('{order}', '{SELLER}');
        INSERT INTO sicoob_order_items(id, order_id, product_id, product_name, quantity, unit_price, line_total_amount,
          personalization_snapshot)
        VALUES ('{one}', '{order}', gen_random_uuid(), 'caneta', 10, 5, 50, '{{"personalizations":[{{"technique_id":"laser"}}]}}'),
               ('{two}', '{order}', gen_random_uuid(), 'mochila', 10, 5, 50, '{{}}');""")
        return order, one, two

    def send(order, item_id=None):
        digest = 'a' * 64
        path = f'{order}/artwork/{uuid.uuid4()}.png'
        identity = json.dumps({'bucket': 'sicoob-order-documents', 'path': path, 'sha256': digest,
                               'verifier': 'sicoob-artwork-register', 'byte_size': 10, 'verified_at': 'x'})
        item_arg = f", '{item_id}'" if item_id else ''
        art = scalar(f"SET test.role='service_role'; SELECT create_sicoob_order_artwork_version("
                     f"'{SELLER}', '{order}', '{path}', '{digest}', '{identity}'{item_arg});")
        sql(f"SET test.uid='{BOSS}'; SELECT decide_sicoob_order_artwork('{art}', 'approved');")
        return art

    def state(art):
        return scalar(f"SELECT status FROM sicoob_order_artwork_versions WHERE id='{art}';")

    def production_error(order):
        return sql(f"BEGIN; UPDATE sicoob_orders SET status='in_production' WHERE id='{order}'; ROLLBACK;",
                   check=False).stderr

    def approved_order():
        order, one, two = new_order()
        return order, one, send(order), send(order, one), send(order, two)

    for label, change in (('quantidade', 'quantity=80'), ('produto', 'product_id=gen_random_uuid()'),
                          ('técnica', """personalization_snapshot='{"personalizations":[{"technique_id":"silk"}]}'""")):
        order, one, whole, mine, other = approved_order()
        sql(f"UPDATE sicoob_order_items SET {change} WHERE id='{one}';")
        expect(f'pedido: mudar {label} cai a arte do item e a do pedido inteiro',
               (state(mine), state(whole), state(other)) == ('invalidated', 'invalidated', 'approved'))
        expect(f'pedido: mudar {label} bloqueia a produção', 'precisa estar aprovada' in production_error(order))

    order, one, whole, mine, _ = approved_order()
    sql(f"UPDATE sicoob_order_items SET unit_price=9 WHERE id='{one}';")
    expect('pedido: mudar só o preço mantém as aprovações',
           (state(mine), state(whole)) == ('approved', 'approved') and not production_error(order))
    sql(f"SET test.uid='{SELLER}'; SELECT mutate_sicoob_order_item('{order}', 'add', NULL, gen_random_uuid(), 'caderno', 5, 3);")
    expect('pedido: adicionar item cai a arte do pedido inteiro e mantém a por item',
           (state(whole), state(mine)) == ('invalidated', 'approved'))

    order, _, two = new_order()
    whole = send(order)
    sql(f"SET test.uid='{SELLER}'; SELECT mutate_sicoob_order_item('{order}', 'remove', '{two}');")
    expect('pedido: remover item cai a arte do pedido inteiro', state(whole) == 'invalidated')
    renewed = send(order)
    expect('pedido: nova versão aprovada destrava a produção',
           state(renewed) == 'approved' and not production_error(order), production_error(order))
    r = sql("SELECT set_config('app.sicoob_artwork_operation', 'decide', false); UPDATE sicoob_order_artwork_versions "
            f"SET status='invalidated', invalidated_at=now(), invalidation_reason='x' WHERE id='{renewed}';", check=False)
    expect('pedido: invalidação fora do gatilho é recusada', 'invalidação da arte' in r.stderr, r.stderr or 'aceito')


try:
    command(['docker', 'run', '--rm', '-d', '--name', CONTAINER, '--network', 'none',
             '-e', 'POSTGRES_HOST_AUTH_METHOD=trust', 'postgres:16-alpine'])
    wait_for_postgres(command, CONTAINER)
    sql(SCHEMA + ORDER_ARTWORK + '\n'.join(function_sql(n, m) for n, m in FUNCTIONS.items()) + TRIGGERS)
    migration = MIGRATION.read_text()
    sql(migration)
    sql(migration)  # idempotente
    quote_scenarios()
    order_scenarios()
    acl = scalar(
        "SELECT string_agg(proname || ':' || has_function_privilege('anon', oid, 'execute')::text || '/' || "
        "has_function_privilege('authenticated', oid, 'execute')::text, ' ' ORDER BY proname) FROM pg_proc "
        "WHERE proname IN ('invalidate_sicoob_artwork_on_item_change', 'quote_item_art_spec_is_current', "
        "'invalidate_quote_art_on_item_change', 'invalidate_quote_art_on_spec_change', "
        "'protect_art_attachment_decision', 'review_art_attachment', 'art_file_is_item_proof');")
    expect('ACL: anon nunca executa; authenticated só revisão e checagem da prova',
           acl.count('false/false') == 5 and 'review_art_attachment:false/true' in acl
           and 'art_file_is_item_proof:false/true' in acl, acl)
finally:
    command(['docker', 'rm', '-f', '-v', CONTAINER], check=False)

failed = [label for label, ok in checks.items() if not ok]
print(f'\n{len(checks) - len(failed)} ok, {len(failed)} falhas')
raise SystemExit(1 if failed or not checks else 0)
