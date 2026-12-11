"""Simula os chamadores SQL do webhook em PostgreSQL descartável e sem rede."""
from __future__ import annotations

import json
import subprocess
import threading
import time
import uuid
from pathlib import Path

from postgres_ready import wait_for_postgres

ROOT = Path(__file__).resolve().parents[2]
MIGRATION = ROOT / "supabase/migrations/20261029213000_secure_webhook_dispatcher_callers.sql"
CONTAINER = "webhook-internal-auth-" + uuid.uuid4().hex[:10]
PROJECT_URL = "https://staging-sicoob.supabase.co"
SECRET = "s" * 48


def command(args: list[str], *, stdin: str | None = None, check: bool = True):
    result = subprocess.run(args, input=stdin, text=True, capture_output=True, check=False)
    if check and result.returncode:
        raise RuntimeError(result.stderr.strip())
    return result


def sql(statement: str) -> subprocess.CompletedProcess[str]:
    return command([
        "docker", "exec", "-i", CONTAINER, "psql", "-U", "postgres",
        "-v", "ON_ERROR_STOP=1", "-At",
    ], stdin=statement)


def scalar(statement: str) -> str:
    values = [line for line in sql(statement).stdout.splitlines() if line]
    if not values:
        raise RuntimeError("A consulta não retornou valor")
    return values[-1]


def dispatch_quote(quote_id: int) -> None:
    sql(f"""
      INSERT INTO public.quotes(id, quote_number, status, client_name, client_email, total, seller_id)
      VALUES ('00000000-0000-4000-8000-{quote_id:012d}', 'QA-{quote_id}', 'novo', 'Cooperativa QA', 'qa@example.test', 10, '00000000-0000-4000-8000-000000000001');
    """)


result = {
    "ambiente": "PostgreSQL 17 descartável (--network none), credenciais sintéticas",
    "migration": str(MIGRATION.relative_to(ROOT)),
    "banco_canonico_alterado": False,
}

try:
    command([
        "docker", "run", "--rm", "-d", "--name", CONTAINER, "--network", "none",
        "-e", "POSTGRES_HOST_AUTH_METHOD=trust", "postgres:17-alpine",
    ])
    wait_for_postgres(command, CONTAINER)
    sql("""
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role;
      CREATE SCHEMA vault;
      CREATE SCHEMA extensions;
      CREATE TABLE vault.decrypted_secrets(name text, decrypted_secret text, updated_at timestamptz DEFAULT now());
      CREATE TABLE public.webhook_dispatch_test_requests(
        id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        target_url text NOT NULL,
        headers jsonb NOT NULL,
        body jsonb NOT NULL
      );
      CREATE TABLE public.webhook_dispatch_test_config(
        id integer PRIMARY KEY DEFAULT 1,
        fail_http_post boolean NOT NULL DEFAULT false
      );
      INSERT INTO public.webhook_dispatch_test_config DEFAULT VALUES;
      CREATE FUNCTION extensions.http_post(url text, body jsonb, params jsonb, headers jsonb, timeout_milliseconds integer)
      RETURNS bigint LANGUAGE plpgsql AS $$
      DECLARE request_id bigint;
      BEGIN
        IF (SELECT fail_http_post FROM public.webhook_dispatch_test_config WHERE id = 1) THEN
          RAISE EXCEPTION 'simulated pg_net enqueue failure';
        END IF;
        INSERT INTO public.webhook_dispatch_test_requests(target_url, headers, body)
        VALUES (url, headers, body) RETURNING id INTO request_id;
        RETURN request_id;
      END;
      $$;
      CREATE TABLE public.outbound_webhooks(
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        active boolean NOT NULL,
        events text[] NOT NULL,
        retry_policy jsonb NOT NULL
      );
      CREATE TABLE public.webhook_deliveries(
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        webhook_id uuid NOT NULL,
        event text NOT NULL,
        payload jsonb,
        payload_hash text NOT NULL,
        response_body_truncated text,
        attempt integer NOT NULL,
        success boolean NOT NULL,
        error_message text,
        delivered_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE public.inbound_webhook_events(
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        received_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE public.quotes(
        id uuid PRIMARY KEY,
        quote_number text NOT NULL,
        status text NOT NULL,
        client_name text,
        client_email text,
        total numeric NOT NULL,
        seller_id uuid NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE public.orders(
        id uuid PRIMARY KEY,
        order_number text NOT NULL,
        status text NOT NULL,
        client_name text,
        total numeric NOT NULL,
        seller_id uuid NOT NULL
      );
      CREATE TABLE public.discount_approval_requests(
        id uuid PRIMARY KEY,
        quote_id uuid NOT NULL,
        requested_discount_percent numeric NOT NULL,
        status text NOT NULL,
        seller_id uuid NOT NULL
      );
      CREATE TABLE public.kit_share_tokens(
        id uuid PRIMARY KEY,
        kit_id uuid NOT NULL,
        token text NOT NULL,
        client_name text,
        seller_id uuid NOT NULL
      );
    """)
    sql(MIGRATION.read_text(encoding="utf-8"))
    assert scalar("SELECT has_function_privilege('anon', 'public.retry_failed_webhook_deliveries()', 'EXECUTE');") == "f"
    assert scalar("SELECT has_function_privilege('authenticated', 'public.retry_failed_webhook_deliveries()', 'EXECUTE');") == "f"
    assert scalar("SELECT has_function_privilege('service_role', 'public.retry_failed_webhook_deliveries()', 'EXECUTE');") == "t"
    assert scalar("SELECT has_function_privilege('anon', 'public.dispatch_quote_webhook_event()', 'EXECUTE');") == "f"
    assert scalar("SELECT has_function_privilege('authenticated', 'public.dispatch_quote_webhook_event()', 'EXECUTE');") == "f"
    sql("""
      CREATE TRIGGER webhook_dispatch_test
      AFTER INSERT OR UPDATE ON public.quotes
      FOR EACH ROW EXECUTE FUNCTION public.dispatch_quote_webhook_event();
      CREATE TRIGGER webhook_dispatch_orders
      AFTER INSERT OR UPDATE ON public.orders
      FOR EACH ROW EXECUTE FUNCTION public.dispatch_quote_webhook_event();
      CREATE TRIGGER webhook_dispatch_discounts
      AFTER INSERT OR UPDATE ON public.discount_approval_requests
      FOR EACH ROW EXECUTE FUNCTION public.dispatch_quote_webhook_event();
      CREATE TRIGGER webhook_dispatch_kit_shares
      AFTER INSERT OR UPDATE ON public.kit_share_tokens
      FOR EACH ROW EXECUTE FUNCTION public.dispatch_quote_webhook_event();
      INSERT INTO public.outbound_webhooks(id, active, events, retry_policy)
      VALUES ('00000000-0000-4000-8000-000000000002', true,
        ARRAY['quote.created','quote.approved','order.created','discount.requested','discount.approved','kit.shared'],
        '{"max_attempts":3}');
    """)

    dispatch_quote(1)
    assert scalar("SELECT count(*) FROM public.webhook_dispatch_test_requests;") == "0", "trigger deve negar fail-closed sem Vault"

    sql("""
      INSERT INTO vault.decrypted_secrets(name,decrypted_secret) VALUES
        ('sicoob_project_url','http://staging-sicoob.supabase.co'), ('webhook_dispatcher_secret','short');
    """)
    dispatch_quote(3)
    assert scalar("SELECT count(*) FROM public.webhook_dispatch_test_requests;") == "0", "trigger deve negar URL/segredo inválidos"
    sql("DELETE FROM vault.decrypted_secrets;")

    sql(f"""
      INSERT INTO vault.decrypted_secrets(name,decrypted_secret) VALUES
        ('sicoob_project_url','{PROJECT_URL}'), ('webhook_dispatcher_secret','{SECRET}');
    """)
    dispatch_quote(2)
    assert scalar("SELECT count(*) FROM public.webhook_dispatch_test_requests;") == "1", "trigger deve chamar dispatcher com configuração válida"
    headers = json.loads(scalar("SELECT headers::text FROM public.webhook_dispatch_test_requests ORDER BY id DESC LIMIT 1;"))
    assert headers.get("x-sicoob-internal-secret") == SECRET, "trigger deve autenticar com segredo dedicado"
    assert "Authorization" not in headers, "trigger não deve transmitir service_role como bearer"

    sql("""
      UPDATE public.quotes SET status = 'approved'
      WHERE id = '00000000-0000-4000-8000-000000000002';
      INSERT INTO public.orders(id,order_number,status,client_name,total,seller_id) VALUES
        ('00000000-0000-4000-8000-000000000010','RE-QA-10','rascunho','Cooperativa QA',10,'00000000-0000-4000-8000-000000000001'),
        ('00000000-0000-4000-8000-000000000011','PED-QA-11','novo','Cooperativa QA',10,'00000000-0000-4000-8000-000000000001');
      INSERT INTO public.discount_approval_requests(id,quote_id,requested_discount_percent,status,seller_id)
      VALUES ('00000000-0000-4000-8000-000000000020','00000000-0000-4000-8000-000000000002',5,'pending','00000000-0000-4000-8000-000000000001');
      UPDATE public.discount_approval_requests SET status = 'approved'
      WHERE id = '00000000-0000-4000-8000-000000000020';
      INSERT INTO public.kit_share_tokens(id,kit_id,token,client_name,seller_id)
      VALUES ('00000000-0000-4000-8000-000000000030','00000000-0000-4000-8000-000000000031','token-qa','Cooperativa QA','00000000-0000-4000-8000-000000000001');
    """)
    events = json.loads(scalar("""
      SELECT jsonb_agg(body->>'event' ORDER BY id)::text
      FROM public.webhook_dispatch_test_requests;
    """))
    assert events == [
      "quote.created", "quote.approved", "order.created",
      "discount.requested", "discount.approved", "kit.shared",
    ], "migração deve preservar eventos e ignorar rascunho RE-*"

    sql("DELETE FROM vault.decrypted_secrets;")
    retry_without_secret = json.loads(scalar("SELECT public.retry_failed_webhook_deliveries()::text;"))
    assert retry_without_secret == {"ok": False, "error": "webhook_dispatcher_not_configured"}, "retry deve negar sem Vault"

    sql(f"""
      INSERT INTO vault.decrypted_secrets(name,decrypted_secret) VALUES
        ('sicoob_project_url','{PROJECT_URL}'), ('webhook_dispatcher_secret','{SECRET}');
      INSERT INTO public.outbound_webhooks(id, active, events, retry_policy)
      VALUES ('00000000-0000-4000-8000-000000000004', true, ARRAY['quote.created'], '{{"max_attempts":3}}');
      INSERT INTO public.webhook_deliveries(id,webhook_id,event,payload,payload_hash,attempt,success,delivered_at)
      VALUES ('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000002',
        'quote.created','{{"quote_id":"qa"}}','hash-qa',1,false,now());
      INSERT INTO public.webhook_deliveries(id,webhook_id,event,payload,payload_hash,attempt,success,delivered_at)
      VALUES ('00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000004',
        'quote.created','{{"quote_id":"qa"}}','hash-qa',1,true,now());
    """)

    lock_holder = threading.Thread(target=lambda: command([
        "docker", "exec", "-i", CONTAINER, "psql", "-U", "postgres",
        "-v", "ON_ERROR_STOP=1", "-At",
    ], stdin="BEGIN; SELECT pg_advisory_xact_lock(20261029, 213000); SELECT pg_sleep(3); COMMIT;"))
    lock_holder.start()
    lock_acquired = False
    for _ in range(60):
        if scalar("SELECT count(*) FROM pg_locks WHERE locktype='advisory' AND classid::bigint=20261029 AND objid::bigint=213000 AND objsubid=2 AND granted;") == "1":
            lock_acquired = True
            break
        time.sleep(0.05)
    assert lock_acquired, "uma sessão concorrente deve adquirir o advisory lock"
    retry_busy = json.loads(scalar("SELECT public.retry_failed_webhook_deliveries()::text;"))
    assert retry_busy["skipped_busy"] is True and retry_busy["claimed"] == 0, "concorrência deve ser recusada sem claim duplicado"
    lock_holder.join(timeout=10)
    assert not lock_holder.is_alive(), "sessão que segura o advisory lock deve concluir"

    retry_ok = json.loads(scalar("SELECT public.retry_failed_webhook_deliveries()::text;"))
    assert retry_ok["ok"] is True and retry_ok["retried"] == 1 and retry_ok["claimed"] == 1, "retry deve reservar e enfileirar uma tentativa disponível"
    assert scalar("SELECT count(*) FROM public.webhook_retry_claims WHERE attempt = 2;") == "1", "a tentativa deve ser registrada antes do enqueue"
    retry_headers = json.loads(scalar("SELECT headers::text FROM public.webhook_dispatch_test_requests ORDER BY id DESC LIMIT 1;"))
    retry_body = json.loads(scalar("SELECT body::text FROM public.webhook_dispatch_test_requests ORDER BY id DESC LIMIT 1;"))
    assert retry_headers.get("x-sicoob-internal-secret") == SECRET, "retry deve enviar o segredo dedicado"
    assert "Authorization" not in retry_headers, "retry não deve transmitir service_role como bearer"
    assert retry_body.get("target_webhook_id") == "00000000-0000-4000-8000-000000000002", "retry deve indicar somente o webhook que falhou"
    assert retry_body.get("retry_after_attempt") == 1, "retry deve preservar o contador de tentativas"

    # Uma FALHA intermediária da MESMA tentativa reservada (delivery attempt=2,
    # sucesso=false) NÃO pode apagar a claim: o dispatcher ainda pode estar em
    # backoff e a lease precisa valer até ele terminar. Sem esse vínculo, a
    # claim seria removida e a rodada reenfileiraria a MESMA tentativa.
    sql(f"""
      INSERT INTO public.webhook_deliveries(id,webhook_id,event,payload,payload_hash,attempt,success,delivered_at)
      VALUES ('00000000-0000-4000-8000-000000000006','00000000-0000-4000-8000-000000000002',
        'quote.created','{{"quote_id":"qa"}}','hash-qa',2,false,now());
    """)
    retry_claim_intact = json.loads(scalar("SELECT public.retry_failed_webhook_deliveries()::text;"))
    assert retry_claim_intact["ok"] is True and retry_claim_intact["retried"] == 0, "entrega da MESMA tentativa falha não desbloqueia retry imediato"
    assert scalar("SELECT count(*) FROM public.webhook_retry_claims WHERE payload->>'quote_id' = 'qa' AND attempt = 2;") == "1", "claim deve permanecer até o dispatcher concluir (geraçao preservada)"

    sql("""
      UPDATE public.webhook_deliveries SET delivered_at = now() - interval '16 minutes'
      WHERE webhook_id = '00000000-0000-4000-8000-000000000002' AND payload->>'quote_id' = 'qa' AND success = false;
      UPDATE public.webhook_retry_claims SET claimed_at = now() - interval '16 minutes'
      WHERE webhook_id = '00000000-0000-4000-8000-000000000002' AND payload->>'quote_id' = 'qa' AND attempt = 2;
    """)
    retry_after_lease = json.loads(scalar("SELECT public.retry_failed_webhook_deliveries()::text;"))
    assert retry_after_lease["ok"] is True and retry_after_lease["retried"] == 1
    assert scalar("SELECT count(*) FROM public.webhook_retry_claims WHERE attempt = 3;") == "1", "após a lease, o contador deve avançar"
    sql("""
      UPDATE public.webhook_deliveries SET delivered_at = now() - interval '16 minutes'
      WHERE webhook_id = '00000000-0000-4000-8000-000000000002' AND payload->>'quote_id' = 'qa' AND success = false;
      UPDATE public.webhook_retry_claims SET claimed_at = now() - interval '16 minutes'
      WHERE webhook_id = '00000000-0000-4000-8000-000000000002' AND payload->>'quote_id' = 'qa';
    """)
    retry_max = json.loads(scalar("SELECT public.retry_failed_webhook_deliveries()::text;"))
    assert retry_max["ok"] is True and retry_max["retried"] == 0 and retry_max["skipped_max_attempts"] == 1
    assert scalar("SELECT count(*) FROM public.webhook_dispatch_test_requests;") == "8", "retry no limite não pode disparar outra chamada"
    sql("""
      INSERT INTO public.webhook_deliveries(id,webhook_id,event,payload,payload_hash,attempt,success,delivered_at)
      VALUES ('00000000-0000-4000-8000-000000000007','00000000-0000-4000-8000-000000000002',
        'quote.created','{\"quote_id\":\"qa\"}','hash-qa',3,true,now());
    """)
    retry_after_success = json.loads(scalar("SELECT public.retry_failed_webhook_deliveries()::text;"))
    assert retry_after_success["ok"] is True and retry_after_success["retried"] == 0, "entrega confirmada não pode ser reenfileirada"
    sql("""
      INSERT INTO public.webhook_retry_claims(webhook_id,event,payload,payload_hash,attempt,claimed_at)
      VALUES ('00000000-0000-4000-8000-000000000002','quote.created','{\"quote_id\":\"replay\"}','hash-replay-old',2,now() - interval '20 minutes');
      INSERT INTO public.webhook_deliveries(id,webhook_id,event,payload,payload_hash,attempt,success,delivered_at)
      VALUES ('00000000-0000-4000-8000-000000000009','00000000-0000-4000-8000-000000000002',
        'quote.created','{\"quote_id\":\"replay\"}','hash-replay-new',1,false,now());
    """)
    retry_replay_generation = json.loads(scalar("SELECT public.retry_failed_webhook_deliveries()::text;"))
    assert retry_replay_generation["retried"] == 1 and retry_replay_generation["skipped_claim_conflicts"] == 0
    assert scalar("SELECT count(*) FROM public.webhook_retry_claims WHERE payload_hash = 'hash-replay-new' AND attempt = 2;") == "1", "novo replay deve enfileirar tentativa própria (hash novo) sem conflito"
    assert scalar("SELECT count(*) FROM public.webhook_retry_claims WHERE payload_hash = 'hash-replay-old' AND attempt = 2;") == "1", "claim da geração anterior não pode ser apagada por entrega de tentativa inferior (senão a rodada reenfileiraria a MESMA reserva)"
    sql("""
      INSERT INTO public.webhook_deliveries(id,webhook_id,event,payload,payload_hash,attempt,success,delivered_at)
      VALUES ('00000000-0000-4000-8000-000000000008','00000000-0000-4000-8000-000000000002',
        'quote.created','{"quote_id":"enqueue-failure"}','hash-failure',1,false,now());
      UPDATE public.webhook_dispatch_test_config SET fail_http_post = true WHERE id = 1;
    """)
    retry_enqueue_failure = json.loads(scalar("SELECT public.retry_failed_webhook_deliveries()::text;"))
    assert retry_enqueue_failure["ok"] is True and retry_enqueue_failure["retried"] == 0 and retry_enqueue_failure["claimed"] == 1 and retry_enqueue_failure["enqueue_errors"] == 1, "erro do enqueue deve ser contado sem fingir envio"
    assert scalar("SELECT count(*) FROM public.webhook_retry_claims WHERE payload->>'quote_id' = 'enqueue-failure' AND attempt = 2;") == "1", "claim deve sobreviver a erro de enqueue"
    sql("""
      UPDATE public.webhook_dispatch_test_config SET fail_http_post = false WHERE id = 1;
      INSERT INTO public.outbound_webhooks(id, active, events, retry_policy)
      VALUES ('00000000-0000-4000-8000-000000000005', true, ARRAY['quote.created'], '{"max_attempts":"abc"}');
      INSERT INTO public.webhook_deliveries(id,webhook_id,event,payload,payload_hash,attempt,success,delivered_at)
      VALUES ('00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000005',
        'quote.created','{"quote_id":"invalid-policy"}','hash-invalid',1,false,now());
    """)
    retry_invalid_policy = json.loads(scalar("SELECT public.retry_failed_webhook_deliveries()::text;"))
    assert retry_invalid_policy["ok"] is True and retry_invalid_policy["retried"] == 1, "política inválida não pode derrubar o batch"
    assert scalar("SELECT count(*) FROM public.webhook_retry_claims WHERE payload->>'quote_id' = 'invalid-policy' AND attempt = 2;") == "1", "max_attempts inválido deve usar o padrão conservador e enfileirar"
    sql("""
      INSERT INTO public.webhook_retry_claims(webhook_id,event,payload,payload_hash,attempt,claimed_at)
      VALUES ('00000000-0000-4000-8000-000000000002','quote.created','{\"quote_id\":\"expired\"}','hash-expired',1,now() - interval '91 days');
    """)
    cleanup = json.loads(scalar("SELECT public.cleanup_webhook_logs()::text;"))
    assert cleanup["ok"] is True and cleanup["deleted_retry_claims"] == 1, "limpeza deve remover claims com mais de 90 dias"

    result["resultado"] = "aprovado"
    result["escopo"] = "simulação de contrato SQL com extensão HTTP stubada; não comprova pg_net real ou entrega Edge ponta a ponta"
    result["casos"] = [
        "trigger sem segredo não envia",
        "trigger com URL HTTP ou segredo curto também falha fechado",
        "trigger válido transmite só o segredo dedicado",
        "eventos de orçamento, pedido, desconto e kit são preservados; rascunho RE-* é ignorado",
        "retry sem segredo retorna bloqueio fechado",
        "duas sessões concorrentes não reservam retries em paralelo",
        "retry grava claim antes do enqueue, preserva o contador, respeita lease, backoff e max_attempts",
                "falha intermediária da MESMA tentativa não apaga a claim (lease impede duplicação)",
        "retry identifica apenas o hook falho e um erro de enqueue não perde a tentativa reservada",
        "resultado de sucesso mais recente encerra novos retries",
                "novo replay não herda/limpa claims de geração anterior e não gera conflito",
                "retry_policy com max_attempts inválido usa o padrão conservador sem derrubar o batch",
        "limpeza diária retém claims por 90 dias",
        "nenhum chamador envia Authorization/service_role",
        "ACL permite retry só a postgres/service_role e nega anon/authenticated",
    ]
    print(json.dumps(result, ensure_ascii=False, indent=2))
finally:
    command(["docker", "rm", "-f", "-v", CONTAINER], check=False)
