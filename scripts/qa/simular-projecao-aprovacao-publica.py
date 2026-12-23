#!/usr/bin/env python3
"""Prova a projeção pública do orçamento contra PostgreSQL real, sem saída de rede.

Compara `get_public_quote_approval` antes e depois da migration do EDG-29:
antes a resposta recusada não trazia a observação do cliente nem o contato do
vendedor; depois traz, sem vazar observação de token ainda não respondido e sem
expor perfil excluído. Roda na imagem oficial da Supabase com `--network none`.
"""
from pathlib import Path
import subprocess
import sys
import time
import uuid

IMAGE = "public.ecr.aws/supabase/postgres:17.6.1.063"
ROOT = Path(__file__).resolve().parents[2]
MIGRATION = ROOT / "supabase/migrations/20261223160000_edg29_observacao_do_cliente_na_projecao_publica.sql"
CONTAINER = "sicoob-edg29-" + uuid.uuid4().hex[:10]

VENDEDOR = "11111111-1111-1111-1111-111111111111"
EXCLUIDO = "22222222-2222-2222-2222-222222222222"

FIXTURES = f"""
CREATE TABLE public.profiles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid, full_name text, email text, phone text, deleted_at timestamptz);
CREATE TABLE public.quotes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_number text, client_name text, total numeric, valid_until date, seller_id uuid,
  deleted_at timestamptz, is_latest_version boolean DEFAULT true, subtotal numeric,
  discount_amount numeric, shipping_cost numeric, payment_terms text,
  delivery_time text, notes text);
CREATE TABLE public.quote_approval_tokens (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id text, seller_id uuid, token text, status text DEFAULT 'active', response text,
  response_notes text, responded_at timestamptz, expires_at timestamptz,
  created_at timestamptz DEFAULT now(), viewed_at timestamptz);
CREATE FUNCTION public.quote_approval_content_snapshot(_id uuid) RETURNS jsonb
  LANGUAGE sql AS $$ SELECT '{{"items":[]}}'::jsonb $$;

INSERT INTO public.profiles (user_id, full_name, email, phone)
  VALUES ('{VENDEDOR}', 'Ana Vendedora', 'ana@promo.com', '11999990000');
INSERT INTO public.profiles (user_id, full_name, email, phone, deleted_at)
  VALUES ('{EXCLUIDO}', 'Excluido', 'x@x.com', '1100000000', now());
INSERT INTO public.quotes (quote_number, client_name, total, valid_until, seller_id, notes)
  VALUES ('ORC-1', 'Sicoob', 1000, CURRENT_DATE + 10, '{VENDEDOR}', 'Observacao do vendedor');
INSERT INTO public.quote_approval_tokens (quote_id, seller_id, token, status, response, response_notes, responded_at)
  SELECT id, '{VENDEDOR}', 'tok1', 'responded', 'rejected',
         'Preco acima do orcamento aprovado', now() FROM public.quotes WHERE quote_number = 'ORC-1';
INSERT INTO public.quotes (quote_number, client_name, total, valid_until, seller_id)
  VALUES ('ORC-2', 'Sicoob', 500, CURRENT_DATE + 10, '{EXCLUIDO}');
INSERT INTO public.quote_approval_tokens (quote_id, seller_id, token, status)
  SELECT id, '{EXCLUIDO}', 'tok2', 'active' FROM public.quotes WHERE quote_number = 'ORC-2';
"""

# Corpo vigente da função antes da migration (sem response_notes nem seller).
ANTES = """
CREATE OR REPLACE FUNCTION public.get_public_quote_approval(_token text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE v_token_id uuid; v_payload jsonb;
BEGIN
  SELECT t.id, jsonb_build_object('quote_number', q.quote_number, 'response', t.response,
    'notes', to_jsonb(q)->'notes', 'items', public.quote_approval_content_snapshot(q.id)->'items')
  INTO v_token_id, v_payload
  FROM public.quote_approval_tokens t
  JOIN public.quotes q ON q.id::text = t.quote_id AND q.seller_id = t.seller_id
  WHERE t.token = _token AND t.status IN ('active','responded')
    AND (t.expires_at IS NULL OR t.expires_at > statement_timestamp())
    AND q.deleted_at IS NULL AND q.is_latest_version
    AND (q.valid_until IS NULL OR q.valid_until::date >= CURRENT_DATE)
  ORDER BY t.created_at DESC, t.id LIMIT 1 FOR UPDATE OF t;
  IF v_token_id IS NULL THEN RETURN NULL; END IF;
  UPDATE public.quote_approval_tokens
    SET viewed_at = COALESCE(viewed_at, clock_timestamp()) WHERE id = v_token_id;
  RETURN v_payload;
END; $$;
"""


def command(args, *, stdin=None, check=True):
    return subprocess.run(args, input=stdin, text=True, capture_output=True, check=check)


def sql(value, check=True):
    result = command(
        ["docker", "exec", "-i", CONTAINER, "psql", "-U", "supabase_admin",
         "-d", "postgres", "-X", "-qAt", "-v", "ON_ERROR_STOP=1"],
        stdin=value, check=False,
    )
    if check and result.returncode:
        raise RuntimeError(result.stderr or result.stdout)
    return result


def scalar(query):
    return sql(query).stdout.strip()


def main() -> int:
    try:
        started = command([
            "docker", "run", "--rm", "-d", "--name", CONTAINER, "--network", "none",
            "-e", "POSTGRES_HOST_AUTH_METHOD=trust", IMAGE, "postgres",
            "-D", "/var/lib/postgresql/data",
        ], check=False)
        if started.returncode:
            raise RuntimeError(started.stderr or started.stdout)

        for _ in range(180):
            logs = command(["docker", "logs", CONTAINER], check=False)
            if "PostgreSQL init process complete" in f"{logs.stdout}{logs.stderr}":
                break
            time.sleep(1)
        else:
            raise RuntimeError("initdb nao concluiu")

        for _ in range(120):
            if sql("SELECT 1;", check=False).returncode == 0:
                break
            time.sleep(1)
        else:
            raise RuntimeError("postgres nao ficou pronto")

        sql(FIXTURES)
        sql(ANTES)
        migration = MIGRATION.read_text(encoding="utf-8")

        casos = []

        def checar(nome, condicao, detalhe=""):
            casos.append((nome, bool(condicao), detalhe))

        # --- antes da migration: o defeito ---
        antes = sql("SELECT public.get_public_quote_approval('tok1');").stdout.strip()
        checar(
            "defeito_antigo_esconde_observacao",
            '"response_notes"' not in antes,
            "a resposta recusada nao trazia o que o cliente escreveu",
        )
        checar(
            "defeito_antigo_esconde_vendedor",
            '"seller"' not in antes,
            "o cliente nao sabia com quem falar",
        )

        # --- depois da migration ---
        sql(migration)

        checar(
            "observacao_do_cliente_volta",
            scalar("SELECT public.get_public_quote_approval('tok1')->>'response_notes';")
            == "Preco acima do orcamento aprovado",
        )
        checar(
            "contato_do_vendedor_aparece",
            scalar("SELECT public.get_public_quote_approval('tok1')->'seller'->>'name';")
            == "Ana Vendedora",
            "nome, e-mail e telefone de quem montou a proposta",
        )
        checar(
            "email_e_telefone_do_vendedor",
            scalar("SELECT concat_ws('|', public.get_public_quote_approval('tok1')->'seller'->>'email',"
                   " public.get_public_quote_approval('tok1')->'seller'->>'phone');")
            == "ana@promo.com|11999990000",
        )
        checar(
            "observacao_nao_vaza_antes_da_resposta",
            # `->` devolve jsonb 'null', que nao e SQL NULL: usa-se o operador
            # que distingue chave ausente, null JSON e valor real.
            scalar("SELECT jsonb_typeof(public.get_public_quote_approval('tok2')->'response_notes');")
            == "null",
            "token ainda ativo devolve null, nunca a observacao",
        )
        checar(
            "perfil_excluido_nao_aparece",
            scalar("SELECT jsonb_typeof(public.get_public_quote_approval('tok2')->'seller');")
            == "null",
        )
        checar(
            "resto_da_projecao_intacto",
            scalar("SELECT concat_ws('|', public.get_public_quote_approval('tok1')->>'quote_number',"
                   " public.get_public_quote_approval('tok1')->>'notes');")
            == "ORC-1|Observacao do vendedor",
        )
        checar(
            "token_invalido_continua_null",
            scalar("SELECT (public.get_public_quote_approval('naoexiste') IS NULL);") == "t",
            "token inexistente continua devolvendo SQL NULL, nao um objeto vazio",
        )
        sql(migration)
        checar(
            "reaplicavel",
            scalar("SELECT public.get_public_quote_approval('tok1')->>'response_notes';")
            == "Preco acima do orcamento aprovado",
        )
    finally:
        command(["docker", "rm", "-f", CONTAINER], check=False)

    falhas = 0
    for nome, ok, detalhe in casos:
        marca = "ok  " if ok else "FALHA"
        print(f"{marca} {nome}" + (f" — {detalhe}" if detalhe and not ok else ""))
        falhas += 0 if ok else 1
    print(f"\n{len(casos) - falhas} de {len(casos)} provas passaram")
    return 1 if falhas else 0


if __name__ == "__main__":
    sys.exit(main())
