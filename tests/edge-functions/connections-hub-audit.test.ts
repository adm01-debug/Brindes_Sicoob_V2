import { describe, expect, it } from 'vitest';
import {
  classifyEdgeProbe,
  isCronEvidenceHealthy,
} from '@/../supabase/functions/connections-hub-audit/audit-core';

/**
 * EDG-47: a auditoria do Connections Hub n?o pode aprovar por presun??o.
 * Estes testes travam a regra de "saud?vel" ? job inativo, nunca executado,
 * ?ltima execu??o falha ou fora da janela precisa reprovar.
 */
const AGORA = Date.parse('2026-12-07T12:00:00.000Z');
const MIN = 60 * 1000;

describe('isCronEvidenceHealthy', () => {
  const base = { active: true, last_status: 'succeeded' };

  it('aprova job ativo, bem-sucedido e dentro da janela', () => {
    expect(
      isCronEvidenceHealthy(
        { ...base, last_run_at: new Date(AGORA - 5 * MIN).toISOString() },
        20,
        AGORA,
      ),
    ).toBe(true);
  });

  it('reprova job inativo', () => {
    expect(
      isCronEvidenceHealthy(
        { ...base, active: false, last_run_at: new Date(AGORA - MIN).toISOString() },
        20,
        AGORA,
      ),
    ).toBe(false);
  });

  it('reprova ?ltima execu??o com falha', () => {
    expect(
      isCronEvidenceHealthy(
        { active: true, last_status: 'failed', last_run_at: new Date(AGORA - MIN).toISOString() },
        20,
        AGORA,
      ),
    ).toBe(false);
  });

  it('reprova execu??o antiga al?m da janela', () => {
    expect(
      isCronEvidenceHealthy(
        { ...base, last_run_at: new Date(AGORA - 40 * MIN).toISOString() },
        20,
        AGORA,
      ),
    ).toBe(false);
  });

  it('reprova evid?ncia ausente ou nunca executada', () => {
    expect(isCronEvidenceHealthy(undefined, 20, AGORA)).toBe(false);
    expect(isCronEvidenceHealthy({ ...base, last_run_at: null }, 20, AGORA)).toBe(false);
  });
});

describe('classifyEdgeProbe', () => {
  it('404 significa fun??o n?o implantada', () => {
    expect(classifyEdgeProbe(404).ok).toBe(false);
  });

  it('401/403/405 ainda provam endpoint existente', () => {
    for (const status of [200, 401, 403, 405]) {
      expect(classifyEdgeProbe(status).ok).toBe(true);
    }
  });

  it('429 e 5xx reprovam', () => {
    expect(classifyEdgeProbe(429).ok).toBe(false);
    expect(classifyEdgeProbe(500).ok).toBe(false);
    expect(classifyEdgeProbe(503).ok).toBe(false);
  });
});
