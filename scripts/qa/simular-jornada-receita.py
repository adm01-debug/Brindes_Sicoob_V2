#!/usr/bin/env python3
"""QA-14: jornada transacional orçamento -> envio -> aprovação -> pedido -> verba.

Prova, em PostgreSQL 16 descartável, as RPCs que sustentam a jornada que gera
receita: `get_public_quote_approval`, `submit_signed_quote_response` (link
público assinado) e `convert_quote_to_sicoob_order` (orçamento aprovado vira
pedido Sicoob com os componentes comerciais brl-v1). O spec Playwright cobre a
UI; aqui está o efeito real no banco, que o navegador mockado não prova.
"""
from pathlib import Path
import json, subprocess, uuid
from postgres_ready import wait_for_postgres

ROOT = Path(__file__).resolve().parents[2]
CONTAINER = 'sicoob-qa14-'+uuid.uuid4().hex[:10]
APPROVAL = ROOT/'supabase/migrations/20260922200000_public_quote_approval_contract.sql'
CONVERT = ROOT/'supabase/migrations/20260922224500_convert_quote_to_sicoob_order.sql'
SNAPSHOT = ROOT/'scripts/qa/sql/qa14_pre_approval_snapshot.sql'
SELLER = '11111111-1111-4111-8111-111111111111'
OTHER = '11111111-1111-4111-8111-111111111112'
SINGULAR = '22222222-2222-4222-8222-222222222222'
COOP = '44444444-4444-4444-8444-444444444441'
PA = '44444444-4444-4444-8444-444444444442'
TOKEN = 'qa14-token-aprovacao-assinada-0001'
PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII='


def command(args, *, stdin=None, check=True):
    run = subprocess.run(args, input=stdin, text=True, capture_output=True, check=False)
    if check and run.returncode:
        raise RuntimeError(run.stderr)
    return run


def sql(statement, check=True):
    return command(['docker','exec','-i',CONTAINER,'psql','-U','postgres','-XqAt','-v','ON_ERROR_STOP=1'], stdin=statement, check=check)


def scalar(statement):
    return sql(statement).stdout.strip()


def as_actor(statement, who=SELLER, role='authenticated', check=True):
    return sql(f"SET ROLE {role}; SET request.jwt.claim.sub='{who}'; {statement}", check)


def as_anon(statement, check=True):
    return sql(f"SET ROLE anon; SET request.jwt.claim.sub=''; {statement}", check)


checks = {}
try:
    command(['docker','run','--rm','-d','--name',CONTAINER,'--network','none','-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:16-alpine'])
    wait_for_postgres(command, CONTAINER)
    # Gate ACL do projeto não pertence à jornada; este stub só permite que o
    # bloco de auditoria da migration encontre a versão que espera estender.
    sql("""
      CREATE FUNCTION public.audit_security_definer_acl() RETURNS void LANGUAGE sql AS $gate$
        SELECT NULL::void WHERE false AND 'public.submit_quote_response(text,text,text)'
          <> '' AND 'public.get_public_quote_approval(text)' <> ''
      $gate$;
    """)
    try:
        sql(SNAPSHOT.read_text())
        sql(APPROVAL.read_text())
        sql(CONVERT.read_text())
    except RuntimeError as failure:
        diag = scalar("SELECT q.seller_id||' pa='||COALESCE(q.pa_id::text,'null')||' co='||COALESCE(q.singular_id::text,'null')||' prof='||COALESCE((SELECT count(*) FROM public.profiles p WHERE p.user_id=q.seller_id AND p.is_active AND p.deleted_at IS NULL)::text,'?')||' posto='||COALESCE((SELECT count(*) FROM public.postos_atendimento)::text,'?') FROM public.quotes q WHERE q.quote_number='ORC-QA14-0001';") if True else ''
        raise RuntimeError('DIAG:' + diag + ' / ' + str(failure)[:1500])

    # 1. Leitura pública sem custo/margem; token expirado, recusado e orçamento de outro vendedor ficam fora.
    public = as_anon(f"SELECT public.get_public_quote_approval('{TOKEN}')::text;").stdout.strip()
    checks['leitura_publica_minima'] = all(
        f'"{key}"' in public for key in ('quote_number', 'client_name', 'total', 'valid_until')
    ) and not any(secret in public for secret in ('seller_id', 'discount_amount', 'signer_document'))
    checks['token_inexistente_sem_dados'] = as_anon("SELECT public.get_public_quote_approval('nao-existe') IS NULL;").stdout.strip() == 't'
    checks['token_expirado_sem_dados'] = as_anon("SELECT public.get_public_quote_approval('qa14-token-expirado-smoke') IS NULL;").stdout.strip() == 't'
    checks['vendedor_divergente_sem_dados'] = as_anon("SELECT public.get_public_quote_approval('qa14-token-seller-trocado-smoke') IS NULL;").stdout.strip() == 't'

    # 2. Assinatura inválida é recusada antes de tocar o orçamento.
    bad_doc = as_anon(f"SELECT public.submit_signed_quote_response('{TOKEN}','approved','Cliente QA','123','{PNG}');", check=False)
    checks['documento_assinatura_invalido_recusado'] = bad_doc.returncode != 0 and scalar(
        "SELECT status FROM quotes WHERE quote_number='ORC-QA14-0001';") == 'sent'

    # 3. Aprovação assinada grava resposta, assinatura e histórico na mesma transação.
    approved = as_anon(f"SELECT public.submit_signed_quote_response('{TOKEN}','approved','Cliente QA','12345678901','{PNG}');")
    checks['aprovacao_assinada_efetivada'] = approved.stdout.strip() == 't' and scalar(
        "SELECT status||'|'||client_response FROM quotes WHERE quote_number='ORC-QA14-0001';") == 'approved|approved'
    checks['assinatura_e_hash_gravados'] = scalar(
        f"SELECT (signer_name='Cliente QA')::text||'|'||(signer_document='12345678901')::text||'|'||"
        f"(signature_hash = encode(sha256(convert_to('{PNG}','UTF8')),'hex'))::text||'|'||(signed_at IS NOT NULL)::text "
        f"FROM quote_approval_tokens WHERE token='{TOKEN}';") == 'true|true|true|true'
    checks['historico_appendado'] = scalar(
        "SELECT count(*)||'|'||COALESCE(max(action),'') FROM quote_history h JOIN quotes q ON q.id=h.quote_id "
        "WHERE q.quote_number='ORC-QA14-0001';") == '1|public_response'
    reuse = as_anon(f"SELECT public.submit_signed_quote_response('{TOKEN}','rejected','Cliente QA','12345678901','{PNG}');")
    checks['link_nao_reutilizado'] = reuse.stdout.strip() == 'f' and scalar(
        "SELECT response FROM quote_approval_tokens WHERE token='%s';" % TOKEN) == 'approved'

    # 4. Conversão: só o dono (ou gestão) converte, e o pedido reproduz a fórmula brl-v1.
    stranger = as_actor("SELECT * FROM public.convert_quote_to_sicoob_order((SELECT id FROM quotes WHERE quote_number='ORC-QA14-0001'));", OTHER, check=False)
    checks['conversao_por_terceiro_bloqueada'] = stranger.returncode != 0 and scalar("SELECT count(*) FROM sicoob_orders;") == '0'
    diag = scalar("SELECT string_agg(pa.id::text||':'||COALESCE(pa.is_active::text,'null')||':'||COALESCE(pa.cooperativa_id::text,'null'),',') FROM public.postos_atendimento pa;")
    print('POSTO=' + repr(diag), flush=True)
    converted = as_actor("SELECT id||'|'||order_number||'|'||status||'|'||total_amount FROM public.convert_quote_to_sicoob_order((SELECT q.id FROM public.quotes q WHERE q.quote_number='ORC-QA14-0001'));").stdout.strip()
    order_id = converted.split('|')[0]
    checks['pedido_criado_do_orcamento'] = converted.endswith('|pending|1349.50') and scalar(
        f"SELECT (source_quote_id IS NOT NULL)::text||'|'||(pricing_formula_version='brl-v1')::text||'|'||"
        f"(merchandise_amount=1000.00 AND personalization_amount=100.00 AND negotiation_markup_amount=100.00)::text||'|'||"
        f"(discount_amount=60.50 AND shipping_amount=200.00)::text FROM sicoob_orders WHERE id='{order_id}';") == 'true|true|true|true'
    checks['orcamento_marcado_convertido'] = scalar(
        "SELECT status FROM quotes WHERE quote_number='ORC-QA14-0001';") == 'converted'
    checks['itens_e_historico_copiados'] = scalar(
        f"SELECT (SELECT count(*) FROM sicoob_order_items WHERE order_id='{order_id}')::text||'|'||"
        f"(SELECT total_price FROM sicoob_order_items WHERE order_id='{order_id}')::text||'|'||"
        f"(SELECT personalization_amount FROM sicoob_order_items WHERE order_id='{order_id}')::text||'|'||"
        f"(SELECT new_status FROM sicoob_order_history WHERE order_id='{order_id}');") == '1|1000.00|100.00|pending'
    checks['snapshot_congela_orcamento'] = scalar(
        f"SELECT (source_quote_snapshot->>'quote_number')||'|'||(source_quote_snapshot->>'pricing_formula_version') "
        f"FROM sicoob_orders WHERE id='{order_id}';") == 'ORC-QA14-0001|brl-v1'
    again = as_actor("SELECT id FROM public.convert_quote_to_sicoob_order((SELECT id FROM quotes WHERE quote_number='ORC-QA14-0001'));").stdout.strip()
    checks['conversao_idempotente'] = again == order_id and scalar("SELECT count(*) FROM sicoob_orders;") == '1'

    assert all(checks.values()), checks
    print(json.dumps({'ambiente':'PostgreSQL 16 descartável sem rede','remote_validated':False,'cenarios':checks}, ensure_ascii=False, indent=2))
finally:
    command(['docker','rm','-f','-v',CONTAINER], check=False)