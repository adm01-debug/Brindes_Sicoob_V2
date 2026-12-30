#!/usr/bin/env python3
"""VAR-020: can_manage_connections exige vinculo ativo do supervisor+."""
from pathlib import Path
import json
import time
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
        ['docker', 'exec', '-i', '-u', 'postgres', CONTAINER, 'psql', '-U', 'supabase_admin',
         '-d', 'postgres', '-XqAt', '-v', 'ON_ERROR_STOP=1'],
        stdin=str(statement), check=False,
    )
    if result.returncode:
        raise RuntimeError((result.stderr or '') + (result.stdout or ''))
    return (result.stdout or '').strip()


ACTIVE = '11111111-1111-4111-8111-111111111111'
INACTIVE = '22222222-2222-4222-8222-222222222222'

def flag(statement):
    resultado = sql(statement)
    return resultado.startswith('t')

checks = {}
try:
    # Sem 'check=True' a falha do docker run passava em silencio e o script
    # seguia chamando docker exec num container que nunca existiu.
    subida = command(['docker', 'run', '-d', '--name', CONTAINER,
             '-e', 'POSTGRES_HOST_AUTH_METHOD=trust',
             'supabase/postgres:15.8.1.085',
             'postgres', '-D', '/var/lib/postgresql/data'], check=False)
    if subida.returncode != 0:
        raise RuntimeError('docker run falhou para ' + CONTAINER + ': '
                           + (subida.stderr or subida.stdout or ''))
    for _ in range(60):
        probe = command(['docker', 'exec', '-u', 'postgres', CONTAINER, 'pg_isready', '-U', 'postgres'], check=False)
        if probe.returncode == 0:
            # segundo sinal: o initdb do entrypoint ainda pode estar no ar
            time.sleep(8)
            if command(['docker', 'exec', '-u', 'postgres', CONTAINER, 'psql', '-U', 'supabase_admin', '-d', 'postgres', '-XqAt', '-c', 'select 1'], check=False).returncode == 0:
                break
        time.sleep(1)
    sql(SEED.read_text() + '\n')
    def as_actor(uid, statement, role='authenticated'):
        """Roda a consulta como a propria pessoa, que e como a app chega no gate."""
        claims = '{"sub": "' + uid + '", "role": "' + role + '"}'
        return ("SET ROLE " + role + ";\n"
                   + "SET request.jwt.claims = '" + claims + "';\n"
                   + statement)

    def gate(who, funcao):
        return sql(as_actor(who, "SELECT public." + funcao + "()\n")).startswith('t')

    # Prova de regressao: a propria pessoa desligada entrava nos gates, porque o
    # corpo antigo so olhava o papel. Aqui ela consulta como ela mesma.
    checks['gate_antes_da_correcao_liberava_desligado'] = (
        flag("SELECT NOT public.sicoob_actor_is_active('" + INACTIVE + "')")
        and sql(as_actor(INACTIVE, "SELECT public.var020_gate_sem_vinculo()\n")).startswith('t')
    )
    sql(FIX.read_text() + '\n')

    for who, name in ((ACTIVE, 'ativo'), (INACTIVE, 'inativo')):
        checks[f'supervisor_{name}_carrega_papel'] = flag(
            f"SELECT public.var020_tem_papel_de_supervisor('{who}')")
    checks['desligado_ainda_aparece_no_papel'] = flag(
        f"SELECT NOT public.sicoob_actor_is_active('{INACTIVE}')"
        f" AND public.var020_tem_papel_de_supervisor('{INACTIVE}')")

    checks['gestao_de_conexoes_libera_vinculo_ativo'] = gate(ACTIVE, 'can_manage_connections')
    checks['gestao_de_conexoes_bloqueia_vinculo_inativo'] = not gate(INACTIVE, 'can_manage_connections')
    checks['leitura_de_conexoes_bloqueia_vinculo_inativo'] = not gate(INACTIVE, 'can_view_connections')
    checks['telemetria_bloqueia_vinculo_inativo'] = not gate(INACTIVE, 'can_view_telemetry')
    checks['papel_continua_reconhecido_como_papel'] = flag(
        f"SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = '{INACTIVE}'"
        " AND role = 'supervisor'::public.app_role)")

    print(json.dumps(checks, indent=2, ensure_ascii=False))
finally:
    command(['docker', 'rm', '-f', '-v', CONTAINER], check=False)
