"""Prova quem pode ler o resumo de acesso a dado pessoal (DB-26)."""

from pathlib import Path
import json
import subprocess
import uuid

from postgres_ready import start_supabase_postgres, wait_for_postgres


ROOT = Path(__file__).resolve().parents[2]
CONTAINER = "sicoob-lgpd-resumo-" + uuid.uuid4().hex[:10]
MIGRATION = ROOT / "supabase/migrations/20261222193000_db26_log_acesso_dado_pessoal_lgpd.sql"
FIXTURE = ROOT / "tests/scenarios/sql/lgpd-resumo-acesso-acl-fixture.sql"
ADMIN_ID = "11111111-1111-1111-1111-111111111111"
DEV_ID = "22222222-2222-2222-2222-222222222222"
COMUM_ID = "33333333-3333-3333-3333-333333333333"
SEM_LOGIN_ID = ""


def command(args, *, stdin=None, check=True):
    return subprocess.run(args, input=stdin, text=True, capture_output=True, check=check)


def sql(statement, check=True):
    return command(
        [
            "docker", "exec", "-i", CONTAINER, "psql", "-U", "supabase_admin",
            "-d", "sicoob_simulation", "-X", "-qAt", "-v", "ON_ERROR_STOP=1",
        ],
        stdin=statement,
        check=check,
    )


def actor(role, user_id, statement, *, check=True):
    return sql(
        "BEGIN;\n"
        f"SELECT set_config('request.jwt.claim.sub', '{user_id}', true);\n"
        f"SET LOCAL ROLE {role};\n"
        + statement
        + "\nCOMMIT;",
        check=check,
    )


try:
    image = start_supabase_postgres(command, CONTAINER)
    wait_for_postgres(command, CONTAINER)
    command([
        "docker", "exec", CONTAINER, "createdb", "-U", "supabase_admin",
        "--template=template0", "sicoob_simulation",
    ])
    sql(FIXTURE.read_text())
    sql(MIGRATION.read_text())
    sql(MIGRATION.read_text())

    consulta = "SELECT count(*) FROM public.lgpd_resumo_acesso(30);"

    admin = actor("authenticated", ADMIN_ID, consulta, check=False)
    dev = actor("authenticated", DEV_ID, consulta, check=False)
    comum = actor("authenticated", COMUM_ID, consulta, check=False)
    sem_login = actor("anon", SEM_LOGIN_ID, consulta, check=False)

    checks = {
        "migracao_idempotente": sql(
            "SELECT count(*)=1 FROM pg_proc WHERE proname='lgpd_resumo_acesso';"
        ).stdout.strip() == "t",
        "admin_le_resumo_de_todos": admin.returncode == 0
        and admin.stdout.splitlines()[-1:] == ["3"],
        "dev_le_resumo_de_todos": dev.returncode == 0
        and dev.stdout.splitlines()[-1:] == ["3"],
        "usuario_comum_recusado_42501": comum.returncode == 3
        and "restrito a admin e dev" in (comum.stderr or ""),
        "usuario_comum_nao_ve_nenhuma_linha": "outro@promo.test" not in (comum.stdout or ""),
        "visitante_sem_login_bloqueado": sem_login.returncode != 0,
        "anon_sem_execute": sql(
            "SELECT NOT has_function_privilege('anon', 'public.lgpd_resumo_acesso(integer)', 'EXECUTE');"
        ).stdout.strip() == "t",
        "authenticated_mantem_execute": sql(
            "SELECT has_function_privilege('authenticated', 'public.lgpd_resumo_acesso(integer)', 'EXECUTE');"
        ).stdout.strip() == "t",
    }

    assert all(checks.values()), json.dumps({
        "checks": checks,
        "admin": [admin.returncode, (admin.stdout or "")[-200:], (admin.stderr or "")[-300:]],
        "comum": [comum.returncode, (comum.stderr or "")[-300:]],
    }, ensure_ascii=False)
    print(json.dumps({
        "ambiente": "PostgreSQL Supabase descartavel e sem rede",
        "banco_canonico_alterado": False,
        "imagem": image,
        "cenarios": checks,
    }, ensure_ascii=False, indent=2))
finally:
    command(["docker", "rm", "-f", CONTAINER], check=False)
