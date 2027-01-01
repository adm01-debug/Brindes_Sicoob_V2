import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * PLA-T056 — a verba do PA é validada no servidor.
 *
 * A prova de comportamento roda em Postgres descartável
 * (`scripts/qa/simular-verba-mensal-do-pa-no-orcamento.sql`, 8 cenários). Aqui
 * fica a catraca de CI, que não tem banco: a última redefinição de
 * `quote_respects_pa_alcada` precisa continuar resolvendo o PA por
 * `profiles.user_id` e consultando a verba da competência. A versão anterior
 * procurava por `profiles.id` — coluna com default próprio — e por isso nunca
 * achava o PA: o gate existia e não validava nada.
 */

const MIGRATIONS = join(process.cwd(), 'supabase/migrations');
const ASSINATURA = 'CREATE OR REPLACE FUNCTION public.quote_respects_pa_alcada';

function ultimaDefinicao(): { arquivo: string; corpo: string } {
  const arquivos = readdirSync(MIGRATIONS)
    .filter((nome) => nome.endsWith('.sql'))
    .sort();

  for (let i = arquivos.length - 1; i >= 0; i -= 1) {
    const arquivo = arquivos[i];
    if (arquivo === undefined) continue;
    const sql = readFileSync(join(MIGRATIONS, arquivo), 'utf8');
    const inicio = sql.indexOf(ASSINATURA);
    if (inicio < 0) continue;
    const abre = sql.indexOf('AS $function$', inicio);
    const fecha = sql.indexOf('$function$;', abre);
    if (abre < 0 || fecha < 0) continue;
    return { arquivo, corpo: sql.slice(abre + 'AS $function$'.length, fecha) };
  }

  throw new Error('nenhuma migration define quote_respects_pa_alcada');
}

describe('quote_respects_pa_alcada — verba do PA no servidor', () => {
  const { arquivo, corpo } = ultimaDefinicao();

  it('a definicao vigente e a migration do fix ou mais nova', () => {
    expect(arquivo >= '20261219040000').toBe(true);
  });

  it('resolve o PA do vendedor por user_id, nunca por profiles.id', () => {
    expect(corpo).toMatch(/FROM public\.profiles p WHERE p\.user_id = v_seller/);
    expect(corpo).not.toMatch(/FROM public\.profiles p WHERE p\.id = v_seller/);
  });

  it('prefere o vinculo gravado no proprio orcamento', () => {
    expect(corpo).toMatch(/v_pa_id := NEW\.pa_id;/);
  });

  it('consulta a verba da competencia e recusa quando nao ha linha', () => {
    expect(corpo).toMatch(/pa_verba_estado_para_orcamento\(v_pa_id, v_competence, NEW\.id(, true)?\)/);
    expect(corpo).toMatch(/NOT v_verba\.configurada/);
  });

  it('recusa quando o orcamento mais os em voo passam do saldo livre', () => {
    expect(corpo).toMatch(/v_total \+ COALESCE\(v_verba\.em_voo, 0\) > COALESCE\(v_verba\.disponivel, 0\)/);
  });

  it('mantem o teto por transacao (limite_alcada)', () => {
    expect(corpo).toMatch(/v_total > v_verba\.limite_alcada/);
    expect(corpo).toMatch(/supera a alçada de/);
  });

  it('o helper usa os quatro estados da verba, nao a conta antiga', () => {
    const sql = readFileSync(join(MIGRATIONS, arquivo), 'utf8');
    const helper = sql.slice(
      sql.indexOf('FUNCTION public.pa_verba_estado_para_orcamento'),
      sql.indexOf(ASSINATURA),
    );
    expect(helper).toMatch(/verba_reservada/);
    expect(helper).toMatch(/verba_comprometida/);
    expect(helper).toMatch(/verba_consumida/);
    // `converted` ja ocupa a verba como pedido: contar de novo cobraria em dobro.
    expect(helper).not.toMatch(/'converted'/);
  });

  it('a migration do fix esta na allowlist de aplicacao', () => {
    const allowlist = readFileSync(join(process.cwd(), 'scripts/db/apply-sicoob-migrations.mjs'), 'utf8');
    expect(allowlist).toContain('20261219040000_pla_t056_verba_mensal_do_pa_no_servidor.sql');
  });
});
