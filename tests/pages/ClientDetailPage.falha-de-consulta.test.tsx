/**
 * Falha de consulta ao CRM não é "cliente sem pedidos" nem "cliente não
 * encontrado".
 *
 * A ficha lia só `data` e `isLoading` dos três hooks. Com a consulta falhando,
 * `history` ficava `undefined` e o render caía nos defaults: LTV R$ 0,00,
 * ticket médio R$ 0,00 e "Nenhum pedido registrado para este cliente" — e o
 * vendedor decidia preço e abordagem com base nisso. Mesmo padrão já corrigido
 * em `src/pages/OrdersPage.tsx:132`.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  useCrmCompany: vi.fn(),
  useClientOrdersHistory: vi.fn(),
  useClientTopProducts: vi.fn(),
}));

vi.mock('@/hooks/useCrmCompanies', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useCrmCompanies')>();
  return { ...actual, useCrmCompany: mocks.useCrmCompany };
});
vi.mock('@/hooks/useClientOrdersHistory', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useClientOrdersHistory')>();
  return { ...actual, useClientOrdersHistory: mocks.useClientOrdersHistory };
});
vi.mock('@/hooks/useClientTopProducts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useClientTopProducts')>();
  return { ...actual, useClientTopProducts: mocks.useClientTopProducts };
});
vi.mock('@/components/seo/PageSEO', () => ({ PageSEO: () => null }));
// O dialogo real puxa o Flow inteiro (hooks, streaming, voz). Aqui so
// interessa que ele receba os dados do cliente e que o botao o abra.
vi.mock('@/components/expert/ExpertChatDialog', () => ({
  ExpertChatDialog: ({
    isOpen,
    clientId,
    clientName,
  }: {
    isOpen: boolean;
    clientId?: string;
    clientName?: string;
  }) =>
    isOpen ? (
      <div data-testid="flow-dialog">
        flow:{clientId}:{clientName}
      </div>
    ) : null,
}));

import ClientDetailPage from '@/pages/ClientDetailPage';

const CLIENTE = { id: 'c-1', razao_social: 'Cooperativa Teste', nome_fantasia: 'Coop Teste' };

// `client: undefined` reativaria o valor padrao do parametro, entao a presenca
// do cliente e um booleano explicito.
function cenario({
  clientePresente = true,
  erroClient = false,
  history = undefined as unknown,
  erroHistory = false,
}) {
  mocks.useCrmCompany.mockReturnValue({
    data: clientePresente ? CLIENTE : undefined,
    isLoading: false,
    isError: erroClient,
    refetch: vi.fn(),
  });
  mocks.useClientOrdersHistory.mockReturnValue({
    data: history,
    isLoading: false,
    isError: erroHistory,
    refetch: vi.fn(),
  });
  mocks.useClientTopProducts.mockReturnValue({ data: [], isLoading: false, isError: false });
  return render(
    <MemoryRouter initialEntries={['/clientes/c-1']}>
      <Routes>
        <Route path="/clientes/:id" element={<ClientDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ClientDetailPage: falha de consulta não vira dado verdadeiro', () => {
  beforeEach(() => {
    cleanup();
    for (const m of Object.values(mocks)) m.mockReset();
  });

  it('erro no histórico não mostra LTV zerado nem "nenhum pedido"', () => {
    cenario({ erroHistory: true });
    expect(screen.getByText('Nao foi possivel carregar o historico deste cliente')).toBeTruthy();
    expect(screen.queryByText('Nenhum pedido registrado para este cliente.')).toBeNull();
  });

  it('erro na consulta do cliente não vira "Cliente não encontrado."', () => {
    cenario({ clientePresente: false, erroClient: true });
    expect(screen.getByText('Nao foi possivel carregar este cliente')).toBeTruthy();
    expect(screen.queryByText('Cliente não encontrado.')).toBeNull();
  });

  it('cliente que de fato não existe continua dando "Cliente não encontrado."', () => {
    cenario({ clientePresente: false, erroClient: false });
    expect(screen.getByText('Cliente não encontrado.')).toBeTruthy();
  });

  it('histórico vazio de verdade segue dizendo que não há pedido', () => {
    cenario({ history: { ordersCount: 0, totalLtv: 0, avgTicket: 0, orders: [] } });
    expect(screen.getByText('Nenhum pedido registrado para este cliente.')).toBeTruthy();
    expect(screen.queryByText('Nao foi possivel carregar os pedidos deste cliente.')).toBeNull();
  });
});

describe('ClientDetailPage: Flow abre no modo CRM com o cliente da ficha (DOC-03)', () => {
  beforeEach(() => {
    cleanup();
    for (const m of Object.values(mocks)) m.mockReset();
  });

  it('o botao abre o Flow passando o id e o nome do cliente da ficha', () => {
    cenario({ history: { ordersCount: 0, totalLtv: 0, avgTicket: 0, orders: [] } });
    expect(screen.queryByTestId('flow-dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Perguntar ao Flow sobre este cliente/ }));
    expect(screen.getByTestId('flow-dialog').textContent).toBe('flow:c-1:Coop Teste');
  });
});
