/**
 * SIC-458: duas perdas no histórico de aumento de verba do PA.
 *
 * 1. `requested_limit` é o teto TOTAL pedido (approvalService.ts grava
 *    `current_limit + adicional`), e a tela do PA exibia esse total sob o rótulo
 *    "Aumento de" — o gestor, na mesma fila, sempre mostrou a diferença
 *    (LimitIncreaseApprovalsCard.tsx). PA e gestor liam números diferentes para
 *    o mesmo pedido.
 * 2. A verba servida do cache é a BASE do pedido seguinte (vira `current_limit`).
 *    Com o padrão global do app (staleTime 5 min, refetchOnMount false,
 *    refetchOnWindowFocus false) e sem nenhuma invalidação de `pa-budget` em
 *    todo o `src/`, uma decisão da Singular tomada com a aba aberta não chegava
 *    à tela e o pedido seguinte nascia com teto errado.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';

const mocks = vi.hoisted(() => ({
  getBudgetByPa: vi.fn(),
  listRequests: vi.fn(),
  createRequest: vi.fn(),
}));

vi.mock('@/services/sicoob/budgetService', () => ({
  sicoobBudgetService: { getBudgetByPa: mocks.getBudgetByPa },
}));

vi.mock('@/services/sicoob/approvalService', () => ({
  sicoobApprovalService: {
    listLimitIncreaseRequests: mocks.listRequests,
    createLimitIncreaseRequest: mocks.createRequest,
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user-1' },
    profile: { pa_id: 'pa-1', full_name: 'Joana do PA' },
  }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import PAWalletPage from '@/pages/sicoob/PAWalletPage';

const PEDIDO = {
  id: 'req-1',
  pa_id: 'pa-1',
  requested_by: 'user-1',
  current_limit: 50000,
  requested_limit: 80000,
  reason: 'Demanda extra de dezembro',
  status: 'pending',
  approved_by: null,
  rejection_reason: null,
  created_at: '2026-12-01T10:00:00.000Z',
  updated_at: '2026-12-01T10:00:00.000Z',
};

const VERBA = {
  id: 'budget-1',
  pa_id: 'pa-1',
  verba_total: 50000,
  verba_planejada: 50000,
  verba_reservada: 0,
  verba_comprometida: 0,
  verba_consumida: 0,
};

/**
 * Replica os padrões de produção (src/lib/query-config.ts): sem esse cliente o
 * teste não distingue `refetchOnMount: 'always'` do default do TanStack, que já
 * rebusca porque `staleTime` é 0.
 */
function createProductionLikeClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 10 * 60 * 1000,
        staleTime: 5 * 60 * 1000,
        refetchOnMount: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
      },
      mutations: { retry: false },
    },
  });
}

function renderWallet(client: QueryClient) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <TooltipProvider>
          <PAWalletPage />
        </TooltipProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getBudgetByPa.mockResolvedValue(VERBA);
  mocks.listRequests.mockResolvedValue([PEDIDO]);
  mocks.createRequest.mockResolvedValue({ id: 'req-2' });
});

describe('PAWalletPage — histórico de aumento de verba', () => {
  it('mostra o acréscimo pedido, não o teto total', async () => {
    const user = userEvent.setup();
    renderWallet(createProductionLikeClient());

    await user.click(await screen.findByRole('tab', { name: /Solicitações/i }));

    // 80.000 − 50.000 = 30.000: o mesmo número que a fila do gestor exibe.
    expect(await screen.findByText(/Aumento de\s+R\$\s*30\.000,00/)).toBeTruthy();
    // E o total continua visível, como contexto.
    expect(screen.getByText(/R\$\s*50\.000,00\s*→\s*R\$\s*80\.000,00/)).toBeTruthy();
  });

  it('não chama o teto total de "Aumento de"', async () => {
    const user = userEvent.setup();
    renderWallet(createProductionLikeClient());

    await user.click(await screen.findByRole('tab', { name: /Solicitações/i }));
    await screen.findByText(/Aumento de\s+R\$\s*30\.000,00/);

    expect(screen.queryByText(/Aumento de\s+R\$\s*80\.000,00/)).toBeNull();
  });

  it('rebusca a verba ao remontar, mesmo com o cache ainda fresco', async () => {
    const client = createProductionLikeClient();

    const primeira = renderWallet(client);
    await waitFor(() => expect(mocks.getBudgetByPa).toHaveBeenCalledTimes(1));
    primeira.unmount();

    renderWallet(client);
    // Sem `refetchOnMount: 'always'` o cache de 5 min seria servido e a base do
    // próximo pedido ficaria defasada.
    await waitFor(() => expect(mocks.getBudgetByPa).toHaveBeenCalledTimes(2));
  });

  it('invalida a verba ao enviar o pedido, para o próximo nascer com a base certa', async () => {
    const user = userEvent.setup();
    renderWallet(createProductionLikeClient());

    await user.click(await screen.findByRole('button', { name: /Aumento de Limite/i }));
    await user.type(screen.getByLabelText(/Valor Adicional/i), '5000');
    await user.type(screen.getByLabelText(/Justificativa/i), 'Campanha de janeiro');
    await user.click(screen.getByRole('button', { name: /Enviar Solicitação/i }));

    await waitFor(() => expect(mocks.createRequest).toHaveBeenCalledTimes(1));
    // A base enviada é a verba planejada medida na tela.
    expect(mocks.createRequest).toHaveBeenCalledWith('pa-1', 5000, 'Campanha de janeiro', 50000);
    // E a verba é rebuscada depois do envio.
    await waitFor(() => expect(mocks.getBudgetByPa).toHaveBeenCalledTimes(2));
  });
});
