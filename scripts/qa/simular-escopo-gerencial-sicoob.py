#!/usr/bin/env python3
"""Valida o escopo gerencial do SIC-011 (migration 20261126160000).

Cobre tres pontos que o CI nao conseguia provar so lendo o SQL:
1. `order_comments_select_scoped` herda o escopo de `orders` (supervisor nao le
   comentario de pedido de outra organizacao).
2. A leitura de `pa_notification_settings` aceita quem a RPC de gravacao aceita
   (supervisor), e `webhook_url` continua fora do GRANT de coluna.
3. A RPC de gravacao preserva o campo que nao veio no payload (NULL = nao mexer,
   string vazia = limpar).
"""

from pathlib import Path
import subprocess
import uuid

from postgres_ready import wait_for_postgres


ROOT = Path(__file__).resolve().parents[2]
MIGRATION = ROOT / "supabase/migrations/20261126160000_sicoob_escopo_gerente_papeis_reais.sql"
CONTAINER = "sicoob-escopo-gerencial-" + uuid.uuid4().hex[:10]

ADMIN = "11111111-1111-1111-1111-111111111111"
SUPERVISOR = "22222222-2222-2222-2222-222222222222"
GERENTE = "33333333-3333-3333-3333-333333333333"
SELLER = "44444444-4444-4444-4444-444444444444"

PA1 = "aaaaaaaa-0000-0000-0000-000000000001"
PA2 = "aaaaaaaa-0000-0000-0000-000000000002"
ORG1 = "bbbbbbbb-0000-0000-0000-000000000001"
ORG2 = "bbbbbbbb-0000-0000-0000-000000000002"
ORDER1 = "cccccccc-0000-0000-0000-000000000001"
ORDER2 = "cccccccc-0000-0000-0000-000000000002"
ORDER3 = "cccccccc-0000-0000-0000-000000000003"
WEBHOOK = "https://hooks.slack.com/services/QA/ESC/SECRETO"
EMAIL = "gestor@vinculado.test"


def command(args, *, stdin=None, check=True):
    response = subprocess.run(args, input=stdin, text=True, capture_output=True, check=False)
    if check and response.returncode != 0:
        raise RuntimeError(response.stderr.strip() or response.stdout.strip())
    return response


def sql(statement, *, check=True):
    return command(
        ["docker", "exec", "-i", CONTAINER, "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-At"],
        stdin=statement,
        check=check,
    )


def secao(inicio, fim=None):
    """Recorta a secao da migration pelo banner `-- N) ...` do cabecalho."""
    linhas = MIGRATION.read_text(encoding="utf-8").splitlines()
    ini = next(i for i, linha in enumerate(linhas) if linha.startswith(inicio))
    if fim is None:
        return "\n".join(linhas[ini:])
    fim_idx = next(i for i, linha in enumerate(linhas) if linha.startswith(fim))
    return "\n".join(linhas[ini:fim_idx])


STUBS = f"""
  CREATE SCHEMA auth;
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;
  CREATE ROLE service_role NOLOGIN;
  CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
    SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$
    SELECT coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{{}}')::jsonb
  $$;

  CREATE TYPE public.app_role AS ENUM (
    'dev', 'admin', 'manager', 'supervisor', 'gerente_pa', 'gestor_compras', 'seller'
  );
  CREATE TABLE public.user_roles (user_id uuid, role public.app_role);
  CREATE TABLE public.qa_user_orgs (user_id uuid, org_id uuid);
  CREATE TABLE public.qa_user_pa (user_id uuid, pa_id uuid);
  CREATE TABLE public.qa_user_coop (user_id uuid, coop_id uuid);

  CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
  RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
  $$;
  CREATE FUNCTION public.is_supervisor_or_above(_user_id uuid)
  RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT public.has_role(_user_id, 'dev') OR public.has_role(_user_id, 'admin')
        OR public.has_role(_user_id, 'manager') OR public.has_role(_user_id, 'supervisor')
  $$;
  CREATE FUNCTION public.can_view_all_sales()
  RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT public.has_role(auth.uid(), 'dev') OR public.has_role(auth.uid(), 'admin')
        OR public.has_role(auth.uid(), 'manager')
  $$;
  CREATE FUNCTION public.get_user_org_ids(_user_id uuid)
  RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT org_id FROM public.qa_user_orgs WHERE user_id = _user_id
  $$;
  CREATE FUNCTION public.is_gerente_pa() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT public.has_role(auth.uid(), 'gerente_pa')
  $$;
  CREATE FUNCTION public.is_gestor_compras() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT public.has_role(auth.uid(), 'gestor_compras')
  $$;
  CREATE FUNCTION public.current_user_pa_id() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT pa_id FROM public.qa_user_pa WHERE user_id = auth.uid() LIMIT 1
  $$;
  CREATE FUNCTION public.current_user_cooperativa_id() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER AS $$
    SELECT coop_id FROM public.qa_user_coop WHERE user_id = auth.uid() LIMIT 1
  $$;

  CREATE TABLE public.postos_atendimento (id uuid PRIMARY KEY, nome text, cooperativa_id uuid);
  CREATE TABLE public.pa_notification_settings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    pa_id uuid NOT NULL REFERENCES public.postos_atendimento(id),
    channel text NOT NULL,
    webhook_url text,
    recipient_email text,
    is_active boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (pa_id, channel)
  );
  -- `orders` fica sem RLS no harness: a subconsulta da policy de comentarios ja
  -- exercita o predicado (o mesmo de `orders_select_scope`), sem replicar a policy.
  CREATE TABLE public.orders (id uuid PRIMARY KEY, seller_id uuid, organization_id uuid);
  CREATE TABLE public.order_comments (
    id uuid PRIMARY KEY,
    order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE
  );

  ALTER TABLE public.pa_notification_settings ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.order_comments ENABLE ROW LEVEL SECURITY;

  CREATE TABLE public.qa_results (name text PRIMARY KEY, ok boolean);
  GRANT SELECT ON public.pa_notification_settings, public.postos_atendimento TO authenticated;
  GRANT SELECT ON public.order_comments, public.orders,tie_placeholder TO authenticated;
  GRANT INSERT, SELECT ON public.qa_results TO authenticated;
"""
STUBS = STUBS.replace("public.orders,tie_placeholder", "public.orders")

SEED = f"""
  INSERT INTO auth.users (id, email) VALUES
    ('{ADMIN}', 'qa-admin@sicoob.test'),
    ('{SUPERVISOR}', 'qa-supervisor@sicoob.test'),
    ('{GERENTE}', 'qa-gerente@sicoob.test'),
    ('{SELLER}', 'qa-seller@sicoob.test');

  INSERT INTO public.postos_atendimento (id, nome, cooperativa_id) VALUES
    ('{PA1}', 'PA Aracaju', '{ORG1}'),
    ('{PA2}', 'PA Salvador', '{ORG2}');

  INSERT INTO public.user_roles (user_id, role) VALUES
    ('{ADMIN}', 'admin'),
    ('{SUPERVISOR}', 'supervisor'),
    ('{GERENTE}', 'gerente_pa'),
    ('{SELLER}', 'seller');

  INSERT INTO public.qa_user_orgs (user_id, org_id) VALUES ('{SUPERVISOR}', '{ORG1}');
  INSERT INTO public.qa_user_pa (user_id, pa_id) VALUES ('{GERENTE}', '{PA1}');

  INSERT INTO public.pa_notification_settings (pa_id, channel, webhook_url, recipient_email, is_active) VALUES
    ('{PA1}', 'slack', '{WEBHOOK}', '{EMAIL}', true),
    ('{PA2}', 'slack', 'https://hooks.slack.com/services/QA/OUTRA', NULL, true);

  INSERT INTO public.orders (id, seller_id, organization_id) VALUES
    ('{ORDER1}', '{ADMIN}', '{ORG1}'),
    ('{ORDER2}', '{SELLER}', '{ORG2}'),
    ('{ORDER3}', '{ADMIN}', NULL);

  INSERT INTO public.order_comments (id, order_id) VALUES
    ('dddddddd-0000-0000-0000-000000000001', '{ORDER1}'),
    ('dddddddd-0000-0000-0000-000000000002', '{ORDER2}'),
    ('dddddddd-0000-0000-0000-000000000003', '{ORDER3}');
"""


def como(usuario, corpo, aal="aal2"):
    """Assume a sessao do usuario. `aal` reproduz o nivel de garantia do JWT:
    aal2 = sessao com segundo fator (exigida pelas RPCs de notificacao)."""
    return f"""
  SET ROLE authenticated;
  SET request.jwt.claim.sub = '{usuario}';
  SET request.jwt.claims = '{{"sub":"{usuario}","role":"authenticated","aal":"{aal}"}}';
  {corpo}
  RESET ROLE;
"""


try:
    command([
        "docker", "run", "--rm", "-d", "--name", CONTAINER,
        "-e", "POSTGRES_PASSWORD=postgres", "--network", "none", "postgres:16-alpine",
    ])
    wait_for_postgres(command, CONTAINER)
    sql(STUBS)
    sql(secao("-- 2) order_comments", "-- 5) limit_increase_requests"))
    sql(secao("-- 6) pa_notification_settings"))
    sql(SEED)

    # Leitura da administracao + primeiro patch (ligar/desligar o canal).
    sql(como(ADMIN, f"""
      INSERT INTO public.qa_results (name, ok) VALUES
        ('admin_le_as_2_configuracoes', (SELECT count(*) = 2 FROM public.pa_notification_settings)),
        ('admin_le_os_3_comentarios', (SELECT count(*) = 3 FROM public.order_comments)),
        ('admin_le_webhook_pela_rpc', (SELECT public.sicoob_pa_slack_webhook('{PA1}') = '{WEBHOOK}'));
      SELECT public.sicoob_pa_notification_settings_set('{PA1}', 'slack', p_is_active := false);
    """))
    sql(f"""
      INSERT INTO public.qa_results (name, ok) VALUES
        ('desligar_canal_preserva_destino', (
          SELECT webhook_url = '{WEBHOOK}' AND recipient_email = '{EMAIL}' AND is_active = false
            FROM public.pa_notification_settings WHERE pa_id = '{PA1}' AND channel = 'slack'
        ));
    """)

    # Segundo patch: troca de e-mail (o webhook tem de sobreviver a ela).
    sql(como(ADMIN, f"""
      SELECT public.sicoob_pa_notification_settings_set('{PA1}', 'slack', p_recipient_email := 'novo@test');
    """))
    sql(f"""
      INSERT INTO public.qa_results (name, ok) VALUES
        ('trocar_email_preserva_webhook', (
          SELECT webhook_url = '{WEBHOOK}' AND recipient_email = 'novo@test' AND is_active = false
            FROM public.pa_notification_settings WHERE pa_id = '{PA1}' AND channel = 'slack'
        ));
    """)

    # Terceiro patch: limpeza explicita do webhook com string vazia.
    sql(como(ADMIN, f"""
      SELECT public.sicoob_pa_notification_settings_set('{PA1}', 'slack', p_webhook_url := '');
    """))
    sql(f"""
      INSERT INTO public.qa_results (name, ok) VALUES
        ('limpeza_de_webhook_com_string_vazia', (
          SELECT webhook_url = '' AND recipient_email = 'novo@test' AND is_active = false
            FROM public.pa_notification_settings WHERE pa_id = '{PA1}' AND channel = 'slack'
        ));
    """)

    # Sessao so com senha (aal1): o papel e de administracao, mas as RPCs de
    # notificacao exigem segundo fator, igual a tela que as chama (AdminRoute).
    sql(como(ADMIN, f"""
      DO $qa$
      BEGIN
        PERFORM public.sicoob_pa_slack_webhook('{PA1}');
        INSERT INTO public.qa_results (name, ok) VALUES ('sem_mfa_nao_le_webhook', false);
      EXCEPTION WHEN insufficient_privilege THEN
        INSERT INTO public.qa_results (name, ok) VALUES ('sem_mfa_nao_le_webhook', true);
      END
      $qa$;
      DO $qa$
      BEGIN
        PERFORM public.sicoob_pa_notification_settings_set('{PA1}', 'slack', p_is_active := false);
        INSERT INTO public.qa_results (name, ok) VALUES ('sem_mfa_nao_grava', false);
      EXCEPTION WHEN insufficient_privilege THEN
        INSERT INTO public.qa_results (name, ok) VALUES ('sem_mfa_nao_grava', true);
      END
      $qa$;
    """, aal="aal1"))

    # Escopo de leitura por papel.
    sql(como(SUPERVISOR, f"""
      INSERT INTO public.qa_results (name, ok) VALUES
        ('supervisor_le_as_2_configuracoes', (SELECT count(*) = 2 FROM public.pa_notification_settings)),
        ('supervisor_le_2_de_3_comentarios', (SELECT count(*) = 2 FROM public.order_comments)),
        ('supervisor_nao_le_comentario_de_outra_org', (
          SELECT count(*) = 0 FROM public.order_comments WHERE order_id = '{ORDER2}'
        ));
    """) + como(GERENTE, f"""
      INSERT INTO public.qa_results (name, ok) VALUES
        ('gerente_pa_le_so_o_proprio_pa', (SELECT count(*) = 1 FROM public.pa_notification_settings)),
        ('gerente_pa_nao_le_comentario', (SELECT count(*) = 0 FROM public.order_comments));
      DO $qa$
      BEGIN
        PERFORM public.sicoob_pa_notification_settings_set('{PA1}', 'slack', p_is_active := true);
        INSERT INTO public.qa_results (name, ok) VALUES ('gerente_pa_nao_grava', false);
      EXCEPTION WHEN insufficient_privilege THEN
        INSERT INTO public.qa_results (name, ok) VALUES ('gerente_pa_nao_grava', true);
      END
      $qa$;
      DO $qa$
      BEGIN
        PERFORM public.sicoob_pa_slack_webhook('{PA1}');
        INSERT INTO public.qa_results (name, ok) VALUES ('gerente_pa_nao_le_webhook', false);
      EXCEPTION WHEN insufficient_privilege THEN
        INSERT INTO public.qa_results (name, ok) VALUES ('gerente_pa_nao_le_webhook', true);
      END
      $qa$;
    """) + como(SELLER, f"""
      INSERT INTO public.qa_results (name, ok) VALUES
        ('vendedor_le_so_o_proprio_comentario', (SELECT count(*) = 1 FROM public.order_comments));
    """))

    coluna = sql(como(ADMIN, "SELECT webhook_url FROM public.pa_notification_settings LIMIT 1;"), check=False)
    if coluna.returncode == 0 or "permission denied" not in coluna.stderr:
        raise RuntimeError(f"webhook_url foi entregue ao navegador: {coluna.stdout!r} {coluna.stderr!r}")

    resultados = sql("SELECT name, ok FROM public.qa_results ORDER BY name;")
    linhas = [linha.split("|") for linha in resultados.stdout.splitlines() if linha.strip()]
    falhas = [nome for nome, ok in linhas if ok != "t"]
    if falhas:
        raise RuntimeError("Verificacoes reprovadas: " + ", ".join(falhas))

    print(f"Escopo gerencial SIC-011: {len(linhas)} verificacoes aprovadas (RLS, RPC e coluna secreta).")
finally:
    command(["docker", "rm", "-f", CONTAINER], check=False)