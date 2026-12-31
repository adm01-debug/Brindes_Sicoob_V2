import { describe, expect, it } from 'vitest';
import {
  declaredRequirements,
  selectSingleTarget,
} from '../../scripts/db/apply-sicoob-migrations.mjs';

// `--so <versao>` existe para aplicar UMA migration aprovada sem arrastar a
// lista inteira. O risco real: a versao escolhida depender de outra que ainda
// nao entrou no banco e a aplicacao falhar no meio. Os testes cobrem as quatro
// recusas e o caminho feliz.
function target(version: string, sql = ''): { version: string; file: string; sql: string } {
  return { version, file: `supabase/migrations/${version}_teste.sql`, sql };
}

describe('selectSingleTarget — --so aplica uma versao so', () => {
  it('devolve apenas a versao pedida', () => {
    const alvo = target('20261227120000');
    const outros = [target('20260101000000'), alvo, target('20261230103000')];
    expect(selectSingleTarget(outros, new Set(), '20261227120000')).toEqual([alvo]);
  });

  it('recusa versao que nao tem 14 digitos', () => {
    expect(() => selectSingleTarget([target('20261227120000')], new Set(), '2026122712'))
      .toThrow(/14 digitos/);
    expect(() => selectSingleTarget([target('20261227120000')], new Set(), ''))
      .toThrow(/14 digitos/);
    expect(() => selectSingleTarget([target('20261227120000')], new Set(), 'abcdefghijklmn'))
      .toThrow(/14 digitos/);
  });

  it('recusa versao fora da allowlist', () => {
    expect(() => selectSingleTarget([target('20261227120000')], new Set(), '20261227999999'))
      .toThrow(/nao esta na allowlist/);
  });

  it('recusa versao ja aplicada', () => {
    const versao = '20261227120000';
    expect(() => selectSingleTarget([target(versao)], new Set([versao]), versao))
      .toThrow(/ja esta aplicada/);
  });

  it('recusa quando a dependencia declarada ainda esta pendente', () => {
    const dependente = target('20261230103000', '-- requer: 20261227120000\nSELECT 1;');
    expect(() => selectSingleTarget([dependente], new Set(), '20261230103000'))
      .toThrow(/requer 20261227120000/);
    // Com a dependencia aplicada, passa.
    expect(selectSingleTarget([dependente], new Set(['20261227120000']), '20261230103000'))
      .toEqual([dependente]);
  });
});

describe('declaredRequirements — leitura do cabecalho', () => {
  it('aceita uma ou varias versoes, separadas por virgula ou espaco', () => {
    expect(declaredRequirements('-- requer: 20261227120000\nSELECT 1;'))
      .toEqual(['20261227120000']);
    expect(declaredRequirements('-- requer: 20261227120000, 20261230103000'))
      .toEqual(['20261227120000', '20261230103000']);
    expect(declaredRequirements('-- requer: 20261227120000 20261230103000'))
      .toEqual(['20261227120000', '20261230103000']);
  });

  it('devolve vazio quando nao ha linha -- requer:', () => {
    expect(declaredRequirements('SELECT 1;')).toEqual([]);
    expect(declaredRequirements('-- so um comentario comum')).toEqual([]);
  });

  it('nao confunde comentario que apenas cita a palavra', () => {
    expect(declaredRequirements('-- isso nao requer: nada\nSELECT 1;')).toEqual([]);
  });
});
