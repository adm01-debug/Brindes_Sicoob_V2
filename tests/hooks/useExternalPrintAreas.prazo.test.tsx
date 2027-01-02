import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke } } }));

import { useExternalPrintAreas } from '@/hooks/useExternalSimulator';

type Pedido = { body: { table: string; filters?: Record<string, unknown> } };
const ok = (records: unknown[]) => ({ data: { success: true, data: { records, count: records.length } }, error: null });
const area = (id: string, tabela: string) => ({
  id, product_id: 'p1', location_code: 'FRENTE', location_name: 'Frente', tabela_preco_id: tabela, is_active: true,
});

function preparar(faixas: () => unknown) {
  invoke.mockImplementation(async (_nome: string, { body }: Pedido) => {
    if (body.table === 'print_area_techniques') return ok([area('a1', 't1'), area('a2', 't2')]);
    if (body.table === 'tabela_preco_gravacao_oficial') return ok([{ id: 't1', nome: 'Laser' }, { id: 't2', nome: 'Silk' }]);
    return faixas();
  });
}

async function prazosNaTela() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const { result } = renderHook(() => useExternalPrintAreas('p1'), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  return result.current.data?.[0].locations[0].techniques.map((t) => t.productionDays);
}

describe('useExternalPrintAreas: prazo da técnica', () => {
  beforeEach(() => {
    invoke.mockReset();
  });

  it('usa o menor prazo das faixas da tabela de preço de cada técnica', async () => {
    preparar(() => ok([
      { tabela_preco_gravacao_id: 't1', prazo_dias: 9 },
      { tabela_preco_gravacao_id: 't1', prazo_dias: 4 },
      { tabela_preco_gravacao_id: 't2', prazo_dias: null },
    ]));
    expect(await prazosNaTela()).toEqual([4, null]);
    const pedido = invoke.mock.calls.map(([, p]) => (p as Pedido).body).find((b) => b.table.endsWith('_faixa'));
    expect(pedido?.filters).toEqual({ tabela_preco_gravacao_id: ['t1', 't2'] });
  });

  it('se as faixas falham, as técnicas continuam disponíveis sem prazo', async () => {
    preparar(() => ({ data: null, error: new Error('fora do ar') }));
    expect(await prazosNaTela()).toEqual([null, null]);
  });
});
