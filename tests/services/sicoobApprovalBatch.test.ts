import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
const getUser = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpc(...args),
    auth: { getUser: () => getUser() },
  },
}));

import { sicoobApprovalService } from '@/services/sicoob/approvalService';

const GESTOR = '11111111-1111-1111-1111-111111111111';

describe('VAR-068 - aprovacao em lote na fila do gestor', () => {
  beforeEach(() => {
    rpc.mockReset();
    getUser.mockReset();
    getUser.mockResolvedValue({ data: { user: { id: GESTOR } } });
  });

  it('aprova cada pedido pela RPC unitaria, que revalida a autoridade sob lock', async () => {
    rpc.mockResolvedValue({ data: null, error: null });

    const resultado = await sicoobApprovalService.approveOrdersInBatch([
      { requestId: 'req-1', orderId: 'ord-1' },
      { requestId: 'req-2', orderId: 'ord-2' },
    ]);

    expect(resultado).toEqual({ approved: 2, failures: [] });
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenNthCalledWith(1, 'approve_sicoob_order', {
      p_request_id: 'req-1',
      p_order_id: 'ord-1',
      p_manager_id: GESTOR,
    });
    expect(rpc).toHaveBeenNthCalledWith(2, 'approve_sicoob_order', {
      p_request_id: 'req-2',
      p_order_id: 'ord-2',
      p_manager_id: GESTOR,
    });
  });

  it('nao derruba o lote quando um pedido e recusado pelo banco', async () => {
    rpc
      .mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({
        data: null,
        error: {
          code: '42501',
          message: 'Ator sem autoridade propria ou delegacao vigente para esta decisao.',
        },
      })
      .mockResolvedValueOnce({ data: null, error: null });

    const resultado = await sicoobApprovalService.approveOrdersInBatch([
      { requestId: 'req-1', orderId: 'ord-1' },
      { requestId: 'req-2', orderId: 'ord-2' },
      { requestId: 'req-3', orderId: 'ord-3' },
    ]);

    expect(resultado.approved).toBe(2);
    expect(resultado.failures).toEqual([
      {
        orderId: 'ord-2',
        message: 'Ator sem autoridade propria ou delegacao vigente para esta decisao.',
      },
    ]);
  });

  it('exige sessao autenticada antes de tocar em qualquer pedido', async () => {
    getUser.mockResolvedValue({ data: { user: null } });

    await expect(
      sicoobApprovalService.approveOrdersInBatch([{ requestId: 'req-1', orderId: 'ord-1' }]),
    ).rejects.toThrow('Usuário não autenticado');
    expect(rpc).not.toHaveBeenCalled();
  });
});
