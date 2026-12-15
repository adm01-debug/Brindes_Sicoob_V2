#!/usr/bin/env python3
"""VAR-020: can_manage_connections exige vinculo ativo do supervisor+."""
from pathlib import Path
import json
import subprocess
import uuid

ROOT = Path(__file__).resolve().parents[2]
CONTAINER = 'sicoob-var020-' + uuid.uuid4().hex[:10]
SEED = ROOT / 'scripts/qa/var020_seed.sql'
FIX = ROOT / 'supabase/migrations/20261215190000_var020_vinculo_ativo_nos_gates.sql'


def command(args, stdin=None, check=True):
    return subprocess.run(args, input=stdin, text=True, capture_output=True, check=check)


def sql(statement):
    result = command(
        ['docker', 'exec', '-i', '-u', 'postgres', CONTAINER, 'psql', '-U', 'postgres',
         '-d', 'sicoob_var020', '-XqAt', '-v', 'ON_ERROR_STOP=1'],
        stdin=statement,
        check=False,
    )
    if result.returncode:
        raise RuntimeError(result.stderr)
    return result.stdout.strip()


def value(statement):
    return sql(statement).splitlines()[-1]


def flag(statement):
    return {'t': True, 'f': False}.get(value(statement), value(statement))


ACTIVE = '11111111-1111-4111-8111-111111111111'
INACTIVE = '22222222-2222-4222-8222-222222222222'

checks = {}
try:
    command(['docker', 'run', '-d', '--name', CONTAINER,
             '-e', 'POSTGRES_PASSWORD=postgres', '-e', 'POSTGRES_DB=sicoob_simulation',
             'supabase/postgres:15.8.1.085'], check=False)
    for _ in range(60):
        probe = command(['docker', 'exec', '-u', 'postgres', CONTAINER, 'pg_isready', '-U', 'postgres'], check=False)
        if probe.returncode == 0:
            break
        import time
        time.sleep(1)
    sql(SEED.read_text())
    sql(FIX.read_text())

    for who, name in ((ACTIVE, 'ativo'), (INACTIVE, 'inativo')):
        checks[f'supervisor_{name}_no_papel'] = flag(
            f"SELECT public.is_supervisor_or_above('{who}')")

    checks['gestao_de_conexoes_libera_vinculo_ativo'] = flag(
        f"SELECT public.can_manage_connections('{ACTIVE}')")
    checks['gestao_de_conexoes_bloqueia_vinculo_inativo'] = not flag(
        f"SELECT public.can_manage_connections('{INACTIVE}')")
    checks['leitura_de_conexoes_bloqueia_vinculo_inativo'] = not flag(
        f"SELECT public.can_view_connections('{INACTIVE}')")
    checks['telemetria_bloqueia_vinculo_inativo'] = not flag(
        f"SELECT public.can_view_telemetry('{INACTIVE}')")
    checks['papel_continua_reconhecido_como_papel'] = flag(
        f"SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = '{INACTIVE}'"
        " AND role = 'supervisor'::public.app_role)")
    print(json.dumps(checks, indent=2, ensure_ascii=False))
finally:
    command(['docker', 'rm', '-f', CONTAINER], check=False)
