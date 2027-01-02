import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildManagementApiBatch, loadAuthorizedTargets } from '../../scripts/db/apply-sicoob-migrations.mjs';

// A E404 (20270101090000 e 20270101090020) ja esta na main e nunca subiu para o
// banco: as duas entram na allowlist do aplicador no fim da ordem cronologica,
// com o hash de cada arquivo, para subirem junto com as aprovadas de dezembro.
// Sem banco: aqui garantimos posicao, hash e o lote de aplicacao.
const CONSOLIDA = {
  versao: '20270101090000',
  arquivo: join(process.cwd(), 'supabase/migrations/20270101090000_e404_consolida_validacoes_orcamento.sql'),
  nome: 'e404_consolida_validacoes_orcamento',
};
const TRAVA = {
  versao: '20270101090020',
  arquivo: join(process.cwd(), 'supabase/migrations/20270101090020_e404_trava_verba_pa_orcamento.sql'),
  nome: 'e404_trava_verba_pa_orcamento',
};

describe('allowlist do aplicador: E404 (consolida validacoes e trava da verba)', () => {
  const targets = loadAuthorizedTargets();

  it.each([CONSOLIDA, TRAVA])('a versao $versao existe e carrega o hash do arquivo da main', ({ versao, arquivo, nome }) => {
    const alvo = targets.find((target) => target.version === versao);
    expect(alvo).toBeDefined();
    expect(alvo?.name).toBe(nome);
    const local = readFileSync(arquivo, 'utf8').replace(/^\uFEFF/, '');
    expect(alvo?.sha256).toBe(createHash('sha256').update(local, 'utf8').digest('hex'));
  });

  it('entram depois da 20261231150000, na ordem certa, só antes do ajuste do lote', () => {
    const versoes = targets.map((target) => target.version);
    const posConsolida = versoes.indexOf(CONSOLIDA.versao);
    const posTrava = versoes.indexOf(TRAVA.versao);
    expect(posConsolida).toBe(versoes.length - 3);
    expect(posTrava).toBe(versoes.length - 2);
    expect(versoes[versoes.length - 1]).toBe('20270102130000');
    expect(versoes[posConsolida]).toBe('20270101090000');
    expect(versoes[posTrava]).toBe('20270101090020');
    expect(versoes.indexOf('20261231150000')).toBeLessThan(posConsolida);
  });

  it('o lote do aplicador carrega as duas versoes', () => {
    const lote = buildManagementApiBatch(targets, new Map());
    expect(lote).toContain(CONSOLIDA.versao);
    expect(lote).toContain(TRAVA.versao);
  });

  it('p_travar_verba aparece nas duas funcoes do lote', () => {
    const lote = buildManagementApiBatch(targets, new Map());
    const alcada = lote.indexOf('CREATE OR REPLACE FUNCTION public.quote_respects_pa_alcada()');
    const verba = lote.indexOf('pa_verba_estado_para_orcamento(v_pa_id, v_competence, NEW.id, true)');
    expect(alcada).toBeGreaterThan(-1);
    expect(verba).toBeGreaterThan(alcada);
    expect(lote).toContain('p_travar_verba boolean DEFAULT false');
  });
});
