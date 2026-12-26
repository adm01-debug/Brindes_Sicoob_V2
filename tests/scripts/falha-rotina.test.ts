import { describe, it, expect } from 'vitest';
import {
  chaveDeFalha,
  corpoDaIssue,
  tituloDaIssue,
} from '../../scripts/ci/falha-rotina.mjs';

describe('QA-43 — notificação de rotina vermelha', () => {
  it('agrupa pela combinação workflow + motivo, não pelo run', () => {
    // Duas execuções falhas do mesmo workflow/motivo têm de cair na MESMA issue,
    // senão o dono acorda com 1 issue por run até fechar a quebra.
    expect(chaveDeFalha('Qualidade contínua', 'qualidade-continua')).toBe(
      chaveDeFalha('Qualidade contínua', 'qualidade-continua'),
    );
    expect(chaveDeFalha('Qualidade contínua', 'a')).not.toBe(
      chaveDeFalha('Qualidade contínua', 'b'),
    );
  });

  it('leva a chave num marcador invisível do corpo', () => {
    const corpo = corpoDaIssue({
      workflow: 'Migration ledger drift',
      motivo: 'ledger',
      runUrl: 'https://github.com/o/r/actions/runs/1',
      sha: 'abc123',
    });
    expect(corpo).toContain(`<!-- falha-rotina:${chaveDeFalha('Migration ledger drift', 'ledger')} -->`);
  });

  it('inclui link do run e commit para dar rastreio', () => {
    const corpo = corpoDaIssue({
      workflow: 'Monthly DB Audit',
      motivo: 'db',
      runUrl: 'https://github.com/o/r/actions/runs/9',
      sha: 'deadbeef',
    });
    expect(corpo).toContain('https://github.com/o/r/actions/runs/9');
    expect(corpo).toContain('deadbeef');
  });

  it('corta detalhe gigante para não estourar o limite da issue', () => {
    const corpo = corpoDaIssue({
      workflow: 'X',
      motivo: 'y',
      runUrl: '',
      sha: '',
      detalhe: 'z'.repeat(20_000),
    });
    expect(corpo.length).toBeLessThan(20_000);
  });

  it('título nomeia o workflow e o motivo', () => {
    expect(tituloDaIssue('Qualidade contínua', 'qualidade-continua')).toBe(
      '[rotina vermelha] Qualidade contínua — qualidade-continua',
    );
  });
});
