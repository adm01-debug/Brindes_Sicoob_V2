"""Valida no banco os avisos de desconto e de comentario (SIC-113).

Cada aviso de comentario tambem e conferido pela RLS: quem recebe precisa
conseguir ler o comentario e o orcamento/pedido a que o link leva.
"""
from pathlib import Path
import subprocess
import uuid

from postgres_ready import wait_for_postgres

ROOT = Path(__file__).resolve().parents[2]
CONTAINER = "sicoob-notificacoes-" + uuid.uuid4().hex[:10]
FIXTURE = ROOT / "tests/scenarios/sql/sic113-notificacoes-fixture.sql"
MIGRATION = ROOT / "supabase/migrations/20261226014500_sic113_notificacoes_desconto_comentarios_no_servidor.sql"


def uid(n):
    return f"00000000-0000-4000-8000-{n:012d}"


ORG, OUTRA_ORG, PA, OUTRO_PA, COOP = (uid(n) for n in range(901, 906))
QUOTE, PEDIDO, PEDIDO_SICOOB, DESCONTO = (uid(n) for n in range(801, 805))

# chave: (nome, papel, ativo, organizacao, pa)
PESSOAS = {
    "vendedor": ("Sergio Vendedor", "vendedor", True, None, None),
    "admin": ("Ana Admin", "admin", True, None, None),
    "manager": ("Maria Gestora", "manager", True, None, None),
    "sup_org": ("Otto Supervisor", "supervisor", True, ORG, None),
    "sup_fora": ("Olga Supervisora", "supervisor", True, OUTRA_ORG, None),
    "gerente_pa": ("Gil Gerente", "gerente_pa", True, None, PA),
    "gerente_outro": ("Gina Gerente", "gerente_pa", True, None, OUTRO_PA),
    "comprador": ("Bruno Comprador", "comprador_singular", True, None, None),
    "inativo": ("Ivo Inativo", "admin", False, None, None),
    "souza_sem_alcada": ("Ana de Souza", "vendedor", True, None, None),
    "lima": ("Ana de Lima", "manager", True, None, None),
    "carla_souza": ("Carla de Souza", "manager", True, None, None),
    "carla_lima": ("Carla de Lima", "manager", True, None, None),
    "teste_pa01": ("Teste Gerente PA 01", "manager", True, None, None),
    "teste_pa02": ("Teste Gerente PA 02", "manager", True, None, None),
}
ID = {chave: uid(i) for i, chave in enumerate(PESSOAS, start=1)}
CHAVE = {valor: chave for chave, valor in ID.items()}


def command(args, *, stdin=None, check=True):
    return subprocess.run(args, input=stdin, text=True, capture_output=True, check=check)


def sql(statement):
    response = command(
        ["docker", "exec", "-i", CONTAINER, "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-qAt"],
        stdin=statement,
        check=False,
    )
    if response.returncode != 0:
        raise RuntimeError(response.stderr.strip())
    return [linha for linha in response.stdout.splitlines() if linha]


def como(pessoa, statement):
    return sql(f"""
      SET request.jwt.claim.sub = '{ID[pessoa]}';
      SET request.jwt.claim.role = 'authenticated';
      SET ROLE authenticated;
      {statement}
    """)


def recebedores():
    return {CHAVE[linha] for linha in sql("SELECT user_id FROM public.workspace_notifications;")}


def limpar():
    sql("""
      DELETE FROM public.workspace_notifications;
      DELETE FROM public.quote_comments;
      DELETE FROM public.order_comments;
      DELETE FROM public.sicoob_order_comments;
    """)


def rls_confirma(tabela_comentario, tabela_alvo, alvo):
    """Todo destinatario enxerga o comentario avisado e o destino do link."""
    linhas = sql("SELECT user_id || '|' || (metadata->>'comment_id') FROM public.workspace_notifications;")
    for linha in linhas:
        pessoa, comentario = linha.split("|")
        visto = como(CHAVE[pessoa], f"""
          SELECT (SELECT count(*) FROM public.{tabela_comentario} WHERE id = '{comentario}')
              || '/' || (SELECT count(*) FROM public.{tabela_alvo} WHERE id = '{alvo}');
        """)
        if visto != ["1/1"]:
            return False
    return bool(linhas)


def comentar_orcamento(autor, texto):
    como(autor, f"""
      INSERT INTO public.quote_comments(quote_id, user_id, content)
      VALUES ('{QUOTE}', '{ID[autor]}', $c${texto}$c$);
    """)


def comentar_pedido(autor, tabela, pedido, texto):
    como(autor, f"""
      INSERT INTO public.{tabela}(order_id, author_id, content)
      VALUES ('{pedido}', '{ID[autor]}', $c${texto}$c$);
    """)


def citar(texto):
    limpar()
    comentar_orcamento("vendedor", texto)
    return recebedores()


checks = {}
try:
    command([
        "docker", "run", "--rm", "-d", "--name", CONTAINER, "--network", "none",
        "-e", "POSTGRES_HOST_AUTH_METHOD=trust", "postgres:17-alpine",
    ])
    wait_for_postgres(command, CONTAINER)
    sql(FIXTURE.read_text())
    for chave, (nome, papel, ativo, org, pa) in PESSOAS.items():
        sql(f"""
          INSERT INTO public.profiles(user_id, full_name, is_active, pa_id)
          VALUES ('{ID[chave]}', '{nome}', {str(ativo).lower()}, {f"'{pa}'" if pa else 'NULL'});
          INSERT INTO public.user_roles VALUES ('{ID[chave]}', '{papel}');
        """)
        if org:
            sql(f"INSERT INTO public.organization_members VALUES ('{org}', '{ID[chave]}');")
    sql(f"""
      INSERT INTO public.quotes(id, quote_number, seller_id, organization_id, negotiation_markup_percent)
      VALUES ('{QUOTE}', 'ORC-1', '{ID["vendedor"]}', '{ORG}', 5);
      INSERT INTO public.orders VALUES ('{PEDIDO}', '{ID["vendedor"]}', '{ORG}');
      INSERT INTO public.sicoob_orders VALUES ('{PEDIDO_SICOOB}', '{ID["vendedor"]}', '{COOP}', '{PA}');
      UPDATE public.profiles SET cooperativa_id = '{COOP}' WHERE user_id = '{ID["comprador"]}';
    """)

    comentar_orcamento("vendedor", "@Maria veja")
    comentar_pedido("vendedor", "sicoob_order_comments", PEDIDO_SICOOB, "@Maria veja")
    checks["antes_da_migration_nao_avisava"] = recebedores() == set()
    limpar()

    sql(MIGRATION.read_text())
    sql(MIGRATION.read_text())
    checks["migration_reentrante"] = True

    checks["supervisor_da_organizacao_e_avisado"] = citar("@Otto confere") == {"sup_org"}
    checks["rls_orcamento_confirma"] = rls_confirma("quote_comments", "quotes", QUOTE)
    checks["citado_sem_alcada_nao_recebe"] = citar(
        "@Olga @Bruno @Gil @Ivo e fulano@ana.com") == set()
    checks["nome_completo_nao_escorrega_para_homonimo"] = citar("@Ana de Souza, veja") == set()
    checks["nome_completo_escolhe_um"] = citar("@Carla de Souza veja") == {"carla_souza"}
    checks["nome_parcial_avisa_os_dois"] = citar("@Carla de novo") == {"carla_souza", "carla_lima"}
    checks["primeira_palavra"] = citar("@Maria, pode ver?") == {"manager"}
    checks["sobrenome"] = citar("@Gestora ok") == {"manager"}
    checks["duas_citacoes"] = citar("@Ana Admin e @Maria Gestora") == {"admin", "manager"}
    checks["numero_no_nome_nao_avisa_homonimo"] = citar("@Teste Gerente PA 02 veja") == {"teste_pa02"}

    limpar()
    comentar_orcamento("sup_org", "vou olhar")
    sql("DELETE FROM public.workspace_notifications;")
    comentar_orcamento("vendedor", "obrigado @Otto Supervisor")
    checks["participante_citado_recebe_uma_linha"] = sql(
        "SELECT type FROM public.workspace_notifications;") == ["quote_mention"]

    linha = "SELECT user_id, title, message, metadata FROM public.workspace_notifications"
    sql(f"INSERT INTO public.workspace_notifications(user_id,title,message,metadata) {linha} ON CONFLICT DO NOTHING;")
    checks["mesma_dedupe_key_nao_duplica"] = len(sql(f"{linha};")) == 1
    sql(f"""INSERT INTO public.workspace_notifications(user_id,title,message,metadata)
            SELECT user_id, title, message, metadata || '{{"push_echo":true}}' FROM public.workspace_notifications;""")
    checks["eco_do_push_passa"] = len(sql(f"{linha};")) == 2

    limpar()
    comentar_pedido("comprador", "sicoob_order_comments", PEDIDO_SICOOB,
                    "@Ana Admin @Otto @Olga @Maria Gestora @Gil @Gina @Sergio @Ivo")
    checks["pedido_sicoob_avisa_gestores_que_o_veem"] = recebedores() == {
        "admin", "sup_org", "sup_fora", "manager", "gerente_pa"}
    checks["pedido_sicoob_link"] = sql(
        "SELECT DISTINCT action_url FROM public.workspace_notifications;"
    ) == [f"/sicoob/pedidos/{PEDIDO_SICOOB}"]
    checks["rls_pedido_sicoob_confirma"] = rls_confirma("sicoob_order_comments", "sicoob_orders", PEDIDO_SICOOB)

    limpar()
    comentar_pedido("vendedor", "order_comments", PEDIDO, "@Ana Admin @Otto @Olga @Gil confiram")
    checks["pedido_avisa_quem_o_ve"] = recebedores() == {"admin", "sup_org"}
    checks["pedido_link"] = sql(
        "SELECT DISTINCT action_url FROM public.workspace_notifications;") == [f"/pedidos/{PEDIDO}"]
    checks["rls_pedido_confirma"] = rls_confirma("order_comments", "orders", PEDIDO)

    limpar()
    sql(f"UPDATE public.profiles SET full_name = '' WHERE user_id = '{ID['vendedor']}';")
    comentar_pedido("vendedor", "order_comments", PEDIDO, "@Ana Admin confira")
    checks["autor_sem_nome_vira_alguem"] = sql(
        "SELECT title FROM public.workspace_notifications;") == ["Alguém mencionou você em um pedido"]
    sql(f"UPDATE public.profiles SET full_name = 'Sergio Vendedor' WHERE user_id = '{ID['vendedor']}';")

    limpar()
    sql(f"""
      INSERT INTO public.discount_approval_requests
        (id, quote_id, seller_id, requested_discount_percent, max_allowed_percent)
      VALUES ('{DESCONTO}', '{QUOTE}', '{ID["vendedor"]}', 15, 10);
    """)
    checks["desconto_avisa_admin_ativo"] = recebedores() == {"admin"}
    checks["desconto_grava_trilha_de_markup"] = sql(
        "SELECT details->>'negotiation_markup_percent' FROM public.admin_audit_log;") == ["5"]
    sql("DELETE FROM public.workspace_notifications;")
    sql(f"UPDATE public.discount_approval_requests SET status='rejected', admin_notes='margem';")
    sql(f"UPDATE public.discount_approval_requests SET status='pending';")
    sql(f"UPDATE public.discount_approval_requests SET status='rejected';")
    checks["decisao_avisa_vendedor_uma_vez"] = sql(
        "SELECT user_id || '|' || action_url FROM public.workspace_notifications;"
    ) == [f'{ID["vendedor"]}|/orcamentos/{QUOTE}']

    checks["cliente_nao_executa_as_funcoes"] = sql("""
      SELECT count(*) FROM pg_proc p, unnest(ARRAY['anon','authenticated']) AS r(papel)
       WHERE p.proname IN ('notify_discount_approval_request','notification_mentioned_users',
                           'notify_quote_comment','notify_order_comment_mentions')
         AND has_function_privilege(r.papel, p.oid, 'execute');
    """) == ["0"]
finally:
    command(["docker", "rm", "-f", CONTAINER], check=False)

falhas = [nome for nome, ok in checks.items() if not ok]
for nome, ok in checks.items():
    print(("ok   " if ok else "FALHA ") + nome)
if falhas or not checks:
    raise SystemExit(f"Simulação SIC-113 falhou: {', '.join(falhas)}")
print(f"Simulação SIC-113: {len(checks)} verificações passaram.")
