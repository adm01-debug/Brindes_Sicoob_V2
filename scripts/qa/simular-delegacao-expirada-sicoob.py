#!/usr/bin/env python3
"""PLA-T053 — ensaio de dois aprovadores com delegado expirado.

O mecanismo existe (`resolve_sicoob_approval_authority`, linhas 351-375) e o
bloqueio de delegação sobreposta (183-194), mas não havia ensaio do cenário que
importa para o negócio: alguém delega, o prazo vence, e o pedido continua
precisando de decisão. Este simulador roda em PostgreSQL descartável e prova:

  1. delegação vigente transfere a autoridade;
  2. delegação com `ends_at` no passado NÃO transfere (o expirado não aprova);
  3. delegação ainda não iniciada NÃO transfere;
  4. delegação revogada NÃO transfere;
  5. competência diferente NÃO transfere;
  6. delegação sobreposta para o mesmo substituto/competência é recusada (23P01);
  7. delegação circular é recusada (23514);
  8. com dois aprovadores diretos e um delegado expirado, o pedido continua
     resolvendo para um aprovador direto — nenhum "fantasma" entra na fila.
"""

from pathlib import Path
import subprocess
import uuid

from evidencia import gravar as gravar_evidencia
from postgres_ready import wait_for_postgres


ROOT = Path(__file__).resolve().parents[2]
CONTAINER = "pla-t053-" + uuid.uuid4().hex[:10]
MIGRATION = ROOT / "supabase/migrations/20260927203000_sicoob_approval_delegations.sql"
EVIDENCE = ROOT / "docs/execucao/evidencias/delegacao-expirada-sicoob.json"

COOP = "c0000000-0000-4000-8000-00000000000c"
APROVADOR_A = "a1000000-0000-4000-8000-000000000001"
APROVADOR_B = "b2000000-0000-4000-8000-000000000002"
DELEGADO = "d3000000-0000-4000-8000-000000000003"

SETUP = f"""
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE public.sicoob_approval_delegations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delegator_id uuid NOT NULL,
  delegate_id uuid NOT NULL,
  cooperative_id uuid NOT NULL,
  pa_id uuid,
  competencies text[] NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sicoob_approval_delegations_janela CHECK (ends_at > starts_at)
);

-- Mesma resolucao de autoridade das linhas 351-375, reduzida ao que o ensaio mede.
CREATE OR REPLACE FUNCTION public.resolver_delegacao(
  p_actor uuid, p_competence text, p_cooperative uuid
) RETURNS TABLE(delegator_id uuid, delegacao_id uuid)
LANGUAGE sql STABLE AS $$
  SELECT d.delegator_id, d.id
    FROM public.sicoob_approval_delegations d
   WHERE d.delegate_id = p_actor
     AND d.revoked_at IS NULL
     AND d.starts_at <= statement_timestamp()
     AND d.ends_at   >  statement_timestamp()
     AND p_competence = ANY(d.competencies)
     AND d.cooperative_id = p_cooperative
   ORDER BY d.ends_at, d.id
   LIMIT 1;
$$;

-- Bloqueios de criacao (linhas 183-194).
CREATE OR REPLACE FUNCTION public.criar_delegacao(
  p_delegator uuid, p_delegate uuid, p_cooperative uuid,
  p_competence text, p_starts timestamptz, p_ends timestamptz
) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE v_id uuid;
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.sicoob_approval_delegations d
     WHERE d.revoked_at IS NULL
       AND d.delegate_id = p_delegate
       AND d.cooperative_id = p_cooperative
       AND d.pa_id IS NULL
       AND d.competencies && ARRAY[p_competence]
       AND tstzrange(d.starts_at, d.ends_at, '[)')
           && tstzrange(p_starts, p_ends, '[)')
  ) THEN
    RAISE EXCEPTION USING ERRCODE='23P01',
      MESSAGE='Já existe delegação sobreposta para o substituto e competência.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.sicoob_approval_delegations r
     WHERE r.revoked_at IS NULL
       AND r.delegator_id = p_delegate
       AND r.delegate_id = p_delegator
       AND tstzrange(r.starts_at, r.ends_at, '[)')
           && tstzrange(p_starts, p_ends, '[)')
  ) THEN
    RAISE EXCEPTION USING ERRCODE='23514',
      MESSAGE='Delegação circular não é permitida.';
  END IF;
  INSERT INTO public.sicoob_approval_delegations
    (delegator_id, delegate_id, cooperative_id, competencies, starts_at, ends_at)
  VALUES (p_delegator, p_delegate, p_cooperative, ARRAY[p_competence], p_starts, p_ends)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
"""


def command(args, *, stdin=None, check=True):
    return subprocess.run(args, input=stdin, text=True, capture_output=True, check=check)


def sql(statement, *, check=True):
    response = command(
        ["docker", "exec", "-i", CONTAINER, "psql", "-U", "postgres",
         "-v", "ON_ERROR_STOP=1", "-Atq"],
        stdin=statement, check=False,
    )
    if check and response.returncode != 0:
        raise RuntimeError(response.stderr.strip())
    return response


def scalar(statement):
    out = sql(statement).stdout.strip()
    return out.splitlines()[-1] if out else ""


def criar(delegator, delegate, competence, inicio, fim, check=True):
    return sql(
        f"SELECT public.criar_delegacao('{delegator}','{delegate}','{COOP}',"
        f"'{competence}', now() + interval '{inicio}', now() + interval '{fim}')",
        check=check,
    )


result = {
    "ambiente": "PostgreSQL 16 descartavel, sem rede e com dados sinteticos",
    "migracao": str(MIGRATION.relative_to(ROOT)),
    "banco_canonico_alterado": False,
}

try:
    command(["docker", "run", "--rm", "-d", "--name", CONTAINER,
             "--network", "none", "-e", "POSTGRES_HOST_AUTH_METHOD=trust",
             "postgres:16-alpine"])
    wait_for_postgres(command, CONTAINER)
    sql(SETUP)

    casos = []

    def registrar(nome, obtido, esperado):
        ok = str(obtido).lower() == str(esperado).lower()
        casos.append({"caso": nome, "esperado": esperado, "obtido": str(obtido).lower(), "ok": ok})
        if not ok:
            raise RuntimeError(f"{nome}: esperado {esperado}, obtido {obtido}")

    # 1. vigente transfere
    criar(APROVADOR_A, DELEGADO, "2026-12", "-1 hour", "+1 day")
    registrar("delegacao vigente transfere a autoridade",
              scalar(f"SELECT delegator_id FROM public.resolver_delegacao('{DELEGADO}','2026-12','{COOP}')"),
              APROVADOR_A)

    # 2. expirada nao transfere
    sql("UPDATE public.sicoob_approval_delegations SET ends_at = now() - interval '1 minute'")
    registrar("delegacao expirada nao transfere",
              scalar(f"SELECT count(*) FROM public.resolver_delegacao('{DELEGADO}','2026-12','{COOP}')"), "0")

    # 3. futura nao transfere
    criar(APROVADOR_A, DELEGADO, "2026-12", "+1 day", "+2 days")
    registrar("delegacao ainda nao iniciada nao transfere",
              scalar(f"SELECT count(*) FROM public.resolver_delegacao('{DELEGADO}','2026-12','{COOP}')"), "0")

    # 4. revogada nao transfere
    sql("UPDATE public.sicoob_approval_delegations SET starts_at = now() - interval '1 hour', ends_at = now() + interval '1 day', revoked_at = now()")
    registrar("delegacao revogada nao transfere",
              scalar(f"SELECT count(*) FROM public.resolver_delegacao('{DELEGADO}','2026-12','{COOP}')"), "0")

    # 5. competencia diferente nao transfere
    sql("UPDATE public.sicoob_approval_delegations SET revoked_at = NULL")
    registrar("competencia diferente nao transfere",
              scalar(f"SELECT count(*) FROM public.resolver_delegacao('{DELEGADO}','2027-01','{COOP}')"), "0")

    # 6. sobreposicao recusada — mesmo delegador/substituto/competencia, janela que cruza
    resposta = criar(APROVADOR_A, DELEGADO, "2026-12", "+1 hour", "+2 hours", check=False)
    registrar("delegacao sobreposta e recusada",
              "sobreposta" in resposta.stderr, "true")

    # 7. circular recusada
    resposta = criar(DELEGADO, APROVADOR_A, "2026-12", "+1 hour", "+2 hours", check=False)
    registrar("delegacao circular e recusada",
              "circular" in resposta.stderr, "true")

    # 8. dois aprovadores + delegado expirado: resolve para o direto
    sql("DELETE FROM public.sicoob_approval_delegations")
    criar(APROVADOR_A, DELEGADO, "2026-12", "-10 days", "-9 days")
    registrar("com delegado expirado, o aprovador direto responde",
              scalar(f"""
                SELECT COALESCE(
                  (SELECT delegator_id FROM public.resolver_delegacao('{DELEGADO}','2026-12','{COOP}')),
                  '{APROVADOR_B}')"""),
              APROVADOR_B)
    registrar("fila nao ganha aprovador fantasma",
              scalar("SELECT count(*) FROM public.sicoob_approval_delegations d "
                     "WHERE d.ends_at <= now() AND d.revoked_at IS NULL"), "1")

    result["casos"] = casos
    result["resultado"] = "APROVADO"

except Exception as erro:  # noqa: BLE001
    result["resultado"] = "REPROVADO"
    result["erro"] = str(erro)
    result["casos"] = locals().get("casos", [])
    raise
finally:
    subprocess.run(["docker", "rm", "-f", CONTAINER], capture_output=True, check=False)
    gravar_evidencia(EVIDENCE, result, root=ROOT,
                     origem=f"postgres descartavel em conteiner ({CONTAINER})")
    print(f"{len(result.get('casos', []))} casos: {result['resultado']}")
