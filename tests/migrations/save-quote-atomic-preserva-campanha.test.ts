/**
 * PLB-13 / SIC-031 — `save_quote_atomic` tem de continuar gravando `campaign_id`
 *
 * Esta catraca NAO olha para uma migration especifica: ela procura, em
 * `supabase/migrations/`, a REDEFINICAO MAIS RECENTE de
 * `public.save_quote_atomic(...)` e exige que ela grave a campanha. E assim de
 * proposito, porque o defeito que ela guarda nao foi um erro de digitacao e sim
 * uma classe de erro:
 *
 *   - 13/12 `20261213030000_plb13_campanha_no_orcamento.sql` fez a funcao gravar
 *     `campaign_id` na criacao e preserva-lo na edicao;
 *   - 18/12 `20261218200000_plb10_tributos_no_salvamento_atomico.sql`, tratando de
 *     TRIBUTOS, redefiniu a funcao inteira e deixou as tres linhas de campanha de
 *     fora. Medido em producao (`pg_get_functiondef`): nenhuma mencao a
 *     `campaign_id` sobrou.
 *
 * `CREATE OR REPLACE` troca o corpo inteiro, entao toda migration que mexe nessa
 * funcao por qualquer motivo precisa recarregar tudo que ela ja fazia. Sem uma
 * catraca que acompanhe a ULTIMA redefinicao, o proximo agente que mexer em outro
 * assunto derruba a campanha de novo e ninguem percebe: a tela manda
 * `campaign_id` no payload e o banco descarta em silencio.
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';

const DIR = 'supabase/migrations';
const ASSINATURA = 'CREATE OR REPLACE FUNCTION public.save_quote_atomic(';

/** Arquivos que redefinem `save_quote_atomic`, do mais antigo ao mais novo. */
function redefinicoes(): string[] {
  return readdirSync(DIR)
    .filter((nome) => nome.endsWith('.sql'))
    .filter((nome) => readFileSync(`${DIR}/${nome}`, 'utf8').includes(ASSINATURA))
    .sort();
}

/** Corpo (entre os `$function$`) da redefinicao dentro de um arquivo. */
function corpoDaFuncao(arquivo: string): string {
  const sql = readFileSync(`${DIR}/${arquivo}`, 'utf8');
  const inicioAssinatura = sql.indexOf(ASSINATURA);
  const abre = sql.indexOf('$function$', inicioAssinatura);
  const fecha = sql.indexOf('$function$', abre + '$function$'.length);
  expect(abre, `nao achei o corpo de save_quote_atomic em ${arquivo}`).toBeGreaterThan(-1);
  expect(fecha, `corpo de save_quote_atomic sem fechamento em ${arquivo}`).toBeGreaterThan(abre);
  return sql.slice(abre, fecha);
}

describe('save_quote_atomic — a ultima redefinicao nao pode largar a campanha', () => {
  const arquivos = redefinicoes();
  const ultima = arquivos.length ? arquivos[arquivos.length - 1]! : '';
  const corpo = ultima ? corpoDaFuncao(ultima) : '';

  it('existe pelo menos uma redefinicao para auditar', () => {
    expect(arquivos.length).toBeGreaterThan(0);
  });

  it(`grava campaign_id ao criar o orcamento (ultima: ${ultima})`, () => {
    // Lista de colunas do INSERT e o valor correspondente.
    const insert = corpo.slice(
      corpo.indexOf('INSERT INTO public.quotes ('),
      corpo.indexOf('RETURNING * INTO v_quote;'),
    );
    expect(insert, 'o INSERT de quotes sumiu — teste precisa ser revisto').not.toBe('');
    expect(insert).toMatch(/\bcampaign_id\b/);
    expect(insert).toMatch(/NULLIF\(p_quote ->> 'campaign_id', ''\)::uuid/);
  });

  it(`preserva campaign_id ao editar o orcamento (ultima: ${ultima})`, () => {
    // `WHERE id = p_quote_id` tambem aparece antes, no `SELECT ... FOR UPDATE`
    // que trava a linha — por isso o fim e procurado A PARTIR do UPDATE.
    const inicioUpdate = corpo.indexOf('UPDATE public.quotes SET');
    const update = corpo.slice(
      inicioUpdate,
      corpo.indexOf('WHERE id = p_quote_id', inicioUpdate),
    );
    expect(update, 'o UPDATE de quotes sumiu — teste precisa ser revisto').not.toBe('');
    // O CASE e o que diferencia "nao mandou campanha" de "mandou campanha vazia":
    // sem ele, um payload sem a chave apagaria o vinculo ja gravado.
    expect(update).toMatch(/campaign_id = CASE WHEN p_quote \? 'campaign_id'/);
    expect(update).toMatch(/ELSE campaign_id END/);
  });

  it('a redefinicao mais recente e a de 20261219020000 (PLB-13 de volta)', () => {
    // Trava de ordem: se alguem acrescentar uma redefinicao depois desta, os dois
    // casos acima passam a auditar o arquivo novo — que e exatamente o que se
    // quer. Este caso so documenta qual arquivo manda hoje.
    expect(ultima).toBe('20261219020000_plb13_campanha_volta_ao_salvamento_atomico.sql');
  });
});
