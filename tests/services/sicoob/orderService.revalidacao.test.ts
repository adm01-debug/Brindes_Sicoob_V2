import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FunctionsHttpError } from '@supabase/supabase-js';

const mocks = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: mocks.invoke }, from: vi.fn(), rpc: vi.fn() },
}));

import { sicoobOrderService } from '@/services/sicoob/orderService';

/** Formato real do supabase-js em resposta não-2xx: `data` nulo, corpo em `error.context`. */
function falhar(status: number, error: string) {
  const resposta = new Response(JSON.stringify({ error }), { status });
  mocks.invoke.mockResolvedValue({ data: null, error: new FunctionsHttpError(resposta) });
}

describe('sicoobOrderService.revalidateReorderQuote', () => {
  beforeEach(() => mocks.invoke.mockReset());

  it('repassa a mensagem de negócio do 409', async () => {
    falhar(409, 'Produto sem estoque suficiente para a quantidade pedida.');

    await expect(sicoobOrderService.revalidateReorderQuote('quote-1')).rejects.toThrow(
      'Produto sem estoque suficiente para a quantidade pedida.',
    );
  });

  it('não expõe o código interno de uma falha do servidor', async () => {
    falhar(500, 'erro_interno');

    await expect(sicoobOrderService.revalidateReorderQuote('quote-1')).rejects.toThrow(
      'Tente novamente em alguns instantes.',
    );
  });
});
