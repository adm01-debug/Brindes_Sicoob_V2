/**
 * Recálculo de preço ao mudar a tiragem.
 *
 * `recalculatePersonalization` engolia os três caminhos de falha (técnica não
 * encontrada, `success: false` do RPC e exceção) com um `return` silencioso, e
 * o chamador disparava `toast.success('Preços recalculados para nova tiragem!')`
 * de qualquer jeito. Resultado: o vendedor mudava de 100 para 1000 unidades,
 * via a confirmação de recálculo e seguia com o preço da tiragem de 100.
 */
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/external-rpc', () => ({ invokeExternalRpc: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() } }));

import { invokeExternalRpc } from '@/lib/external-rpc';
import { toast } from 'sonner';
import { useWizardPricing } from '@/hooks/simulator/useWizardPricing';

const rpc = invokeExternalRpc as unknown as ReturnType<typeof vi.fn>;

function tecnica(id: string, nome: string) {
  return {
    id, printAreaId: id, techniqueId: id, techniqueName: nome, techniqueCode: 'TC',
    maxColors: 4, isDefault: false, isCurved: false, hasPricing: true,
    areaMaxWidth: 10, areaMaxHeight: 10, grupoTecnica: 'g', cobraPorCor: true,
    usaDimensao: true, efetivaLarguraMax: 10, efetivaAlturaMax: 10,
    variacaoLabel: null, shape: null,
  };
}

function local(ids: string[]) {
  return {
    id: 'loc-1', componentId: 'loc-1', componentCode: 'loc-1', componentName: 'Frente',
    locationCode: 'loc-1', locationName: 'Frente', maxWidthCm: 10, maxHeightCm: 10,
    maxAreaCm2: null, areaImageUrl: null, isFromGroup: false,
    availableTechniques: ids.map((id, i) => tecnica(id, `Técnica ${i + 1}`)),
  };
}

function personalizacao(id: string, nome: string) {
  return {
    id: `p-${id}`, index: 0, location: local([id]),
    technique: { id, code: 'TC', name: nome },
    specs: { colors: 2, width: 5, height: 5 },
    pricing: {
      unitPrice: 1, setupPrice: 10, subtotal: 100, totalPrice: 110,
      costPerUnit: 1.1, budgetCode: 'ORC-1', productionDays: 5, _needsRecalc: true,
    },
  };
}

function estado(ids: Array<[string, string]>) {
  return {
    quantity: 1000,
    personalizations: ids.map(([id, nome]) => personalizacao(id, nome)),
    availableLocations: [local(ids.map(([id]) => id))],
    selectedLocation: local(ids.map(([id]) => id)),
    engravingSpecs: { colors: 2, width: 5, height: 5 },
  } as unknown as Parameters<typeof useWizardPricing>[0]['state'];
}

const respostaOk = {
  success: true, unit_price: 2, faturamento_minimo_gravacao: 20, subtotal_pecas: 2000,
  total_price: 2020, production_days: 7, codigo_orcamento: 'ORC-2',
};

async function rodarEfeito(state: Parameters<typeof useWizardPricing>[0]['state'], dispatch = vi.fn()) {
  renderHook(() => useWizardPricing({ state, dispatch }));
  await vi.advanceTimersByTimeAsync(700);
  return dispatch;
}

describe('recálculo ao mudar a tiragem', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    rpc.mockReset();
    vi.mocked(toast.success).mockClear();
    vi.mocked(toast.error).mockClear();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('todas recalculadas: confirma o recálculo e grava o preço novo', async () => {
    rpc.mockResolvedValue(respostaOk);
    const dispatch = await rodarEfeito(estado([['t1', 'Serigrafia']]));
    expect(toast.success).toHaveBeenCalledTimes(1);
    expect(toast.error).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'RECALC_PERSONALIZATION_PRICING' }),
    );
  });

  it('RPC responde success:false: avisa que o preço é da tiragem anterior', async () => {
    rpc.mockResolvedValue({ success: false });
    const dispatch = await rodarEfeito(estado([['t1', 'Serigrafia']]));
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.success).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
    const [titulo, opcoes] = vi.mocked(toast.error).mock.calls[0] as unknown as [string, { description: string }];
    expect(titulo).toMatch(/Não foi possível recalcular/i);
    expect(opcoes.description).toMatch(/Serigrafia/);
    expect(opcoes.description).toMatch(/tiragem anterior/i);
  });

  it('RPC lança: trata como não recalculado', async () => {
    rpc.mockRejectedValue(new Error('rede fora'));
    await rodarEfeito(estado([['t1', 'Serigrafia']]));
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('falha parcial: diz quantas e quais ficaram para trás', async () => {
    rpc.mockImplementation((_fn: string, params: Record<string, unknown>) =>
      Promise.resolve(params.p_area_id === 't2' ? { success: false } : respostaOk));
    await rodarEfeito(estado([['t1', 'Serigrafia'], ['t2', 'Laser']]));
    expect(toast.error).toHaveBeenCalledTimes(1);
    const [titulo, opcoes] = vi.mocked(toast.error).mock.calls[0] as unknown as [string, { description: string }];
    expect(titulo).toMatch(/1 de 2/);
    expect(opcoes.description).toMatch(/Laser/);
    expect(opcoes.description).not.toMatch(/Serigrafia/);
  });
});
