import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * SIC-002 — o vinculo do usuario com a Central nao pode ser trocado por ele mesmo.
 *
 * A 20261222210000 criou `profiles.central_id` sem incluir o campo em
 * `public.guard_profile_authority_fields()`, entao um usuario comum podia trocar
 * o proprio vinculo e passar a enxergar o consolidado da Central inteira.
 *
 * A prova de comportamento roda em Postgres descartavel: usuario comum recebe
 * 42501 ao mudar o proprio central_id e o admin vincula por
 * `vincular_usuario_central`. Aqui fica a catraca de CI, que nao tem banco: a
 * definicao vigente da guarda (a mais recente em supabase/migrations) precisa
 * barrar central_id no INSERT e no UPDATE. Sem isto, uma migration futura que
 * recopie a versao anterior reabre o furo em silencio.
 */

const MIGRATIONS = join(process.cwd(), 'supabase/migrations');
const ASSINATURA = 'CREATE OR REPLACE FUNCTION public.guard_profile_authority_fields';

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

  throw new Error('nenhuma migration define guard_profile_authority_fields');
}

describe('guard_profile_authority_fields — central_id e campo de autoridade', () => {
  const { arquivo, corpo } = ultimaDefinicao();

  it('a definicao vigente e a migration do fix ou mais nova', () => {
    expect(arquivo >= '20261231180000').toBe(true);
  });

  it('recusa central_id no autocadastro', () => {
    const autocadastro = corpo.slice(corpo.indexOf("TG_OP = 'INSERT'"), corpo.indexOf("TG_OP = 'UPDATE'"));
    expect(autocadastro).toMatch(/NEW\.central_id IS NOT NULL/);
  });

  it('recusa a troca de central_id na atualizacao', () => {
    const atualizacao = corpo.slice(corpo.indexOf("TG_OP = 'UPDATE'"));
    expect(atualizacao).toMatch(/NEW\.central_id IS DISTINCT FROM OLD\.central_id/);
  });

  it('mantem os demais campos de autoridade guardados', () => {
    expect(corpo).toMatch(/NEW\.singular_id IS DISTINCT FROM OLD\.singular_id/);
    expect(corpo).toMatch(/NEW\.carteira_id IS DISTINCT FROM OLD\.carteira_id/);
    expect(corpo).toMatch(/NEW\.approval_threshold IS DISTINCT FROM OLD\.approval_threshold/);
  });

  it('a migration do fix esta na allowlist de aplicacao', () => {
    const allowlist = readFileSync(join(process.cwd(), 'scripts/db/apply-sicoob-migrations.mjs'), 'utf8');
    expect(allowlist).toContain('20261231180000_central_id_na_guarda_do_perfil.sql');
  });
});
