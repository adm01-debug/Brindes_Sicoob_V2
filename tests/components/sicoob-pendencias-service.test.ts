import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  limits: vi.fn(),
  artworks: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mocks.from, rpc: mocks.rpc },
}));
vi.mock('@/services/sicoob/approvalService', () => ({
  sicoobApprovalService: { listPendingLimitIncreaseRequests: mocks.limits },
}));
vi.mock('@/services/sicoob/brandCompetenceService', () => ({
  brandCompetenceService: { listPendingArtworkQueue: mocks.artworks },
}));

import { loadGestorPendencias } from '@/services/sicoob/pendenciasService';

function query(result: Record<string, unknown>) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  for (const method of ['select', 'eq', 'in', 'order', 'limit']) {
    chain[method] = vi.fn(() => chain);
  }
  chain.then = vi.fn((resolve, reject) => Promise.resolve(result).then(resolve, reject));
  return chain;
}

describe('pendências do gestor: consulta', () => {
  it('conta só o que o ator decide, na própria cooperativa', async () => {
    const approvals = query({ data: [{ order_id: 'own' }, { order_id: 'other' }], error: null });
    const incidents = query({ data: [], count: 0, error: null });
    mocks.from.mockImplementation((table) =>
      table === 'sicoob_approval_requests' ? approvals : incidents,
    );
    mocks.rpc.mockImplementation((_name, args) =>
      Promise.resolve({ data: { can_decide: args.p_order_id === 'other' }, error: null }),
    );
    mocks.limits.mockResolvedValue([
      { can_decide: true, postos_atendimento: { cooperativa_id: 'c1' } },
      { can_decide: false, postos_atendimento: { cooperativa_id: 'c1' } },
      { can_decide: true, postos_atendimento: { cooperativa_id: 'c2' } },
    ]);
    mocks.artworks.mockResolvedValue([{ cooperative_id: 'c1' }, { cooperative_id: 'c2' }]);

    const result = await loadGestorPendencias('c1');

    expect(result).toMatchObject({ approvals: 1, limitRequests: 1, artworks: 1 });
    expect(incidents.in).toHaveBeenCalledWith('status', ['aberta', 'em_analise', 'reaberta']);
  });
});
