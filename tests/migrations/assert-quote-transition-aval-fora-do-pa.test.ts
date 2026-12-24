import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * SIC-054 — o aval da Singular nao pode partir de quem esta lotado no proprio
 * Ponto de Atendimento do orcamento.
 *
 * A prova de comportamento roda em Postgres descartavel
 * (`scripts/qa/simular-aval-singular-fora-do-pa.sql`, 10 cenarios). Aqui fica a
 * catraca de CI, que nao tem banco: a ultima redefinicao de
 * assert_quote_transition precisa continuar recusando esse ator. Sem isto, uma
 * migration futura que recopie a versao anterior da funcao reabre o furo em
 * silencio, porque a definicao vigente e sempre a mais recente.
 */

const MIGRATIONS = join(process.cwd(), 'supabase/migrations');
const ASSINATURA = 'CREATE OR REPLACE FUNCTION public.assert_quote_transition';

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

  throw new Error('nenhuma migration define assert_quote_transition');
}

describe('assert_quote_transition — aval da Singular fora do proprio PA', () => {
  const { arquivo, corpo } = ultimaDefinicao();

  it('a definicao vigente e a migration do fix ou mais nova', () => {
    expect(arquivo >= '20261219030000').toBe(true);
  });

  it('resolve o PA do orcamento mesmo quando a coluna nasceu nula', () => {
    expect(corpo).toMatch(/v_quote_pa_id\s+uuid\s*:=\s*p_quote\.pa_id;/);
    expect(corpo).toMatch(/SELECT seller\.pa_id INTO v_quote_pa_id/);
  });

  it('recusa a decisao da Singular tomada por quem esta lotado no proprio PA', () => {
    const decisao = corpo.slice(corpo.indexOf("p_new_status IN ('approved_singular', 'rejected_singular')"));
    expect(decisao).toMatch(/decisor\.pa_id = v_quote_pa_id/);
    expect(decisao).toMatch(/v_is_pa_quote/);
    expect(decisao).toMatch(/Ponto de Atendimento do orçamento/);
  });

  it('mantem dev como unico break-glass dessa recusa', () => {
    const decisao = corpo.slice(corpo.indexOf("p_new_status IN ('approved_singular', 'rejected_singular')"));
    const guarda = decisao.slice(0, decisao.indexOf('RAISE EXCEPTION'));
    expect(guarda).toMatch(/NOT public\.has_role\(p_actor_id, 'dev'::public\.app_role\)/);
    expect(guarda).not.toMatch(/'admin'::public\.app_role/);
    expect(guarda).not.toMatch(/'supervisor'::public\.app_role/);
  });

  it('nao afrouxa o gate de envio do orcamento de PA ja existente', () => {
    expect(corpo).toMatch(
      /Orçamento de Ponto de Atendimento exige a aprovação da Singular antes do envio ao cliente/,
    );
    expect(corpo).toMatch(/v_is_seller AND v_is_pa_quote AND p_new_status IN \('pending', 'sent'\)/);
  });

  it('a migration do fix esta na allowlist de aplicacao', () => {
    const allowlist = readFileSync(join(process.cwd(), 'scripts/db/apply-sicoob-migrations.mjs'), 'utf8');
    expect(allowlist).toContain('20261219030000_sic054_aval_da_singular_fora_do_proprio_pa.sql');
  });
});
