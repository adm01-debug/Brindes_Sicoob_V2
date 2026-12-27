import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  maybeSingle: vi.fn(),
  revalidate: vi.fn(),
  items: vi.fn(),
  itemsFilter: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn((table: string) => {
      if (table === 'quote_items') {
        const query = {
          select: () => query,
          eq: (column: string, value: unknown) => {
            mocks.itemsFilter(column, value);
            return query;
          },
          order: () => mocks.items(),
        };
        return query;
      }
      return {
        select: vi.fn(() => ({
          eq: vi.fn(() => ({ maybeSingle: mocks.maybeSingle })),
        })),
      };
    }),
  },
}));

vi.mock('@/services/sicoob/orderService', () => ({
  sicoobOrderService: { revalidateReorderQuote: mocks.revalidate },
}));

import { ReorderCatalogValidityBanner } from '@/components/quotes/ReorderCatalogValidityBanner';

const changedItem = {
  id: 'item-1',
  product_name: 'Caneca térmica',
  color_name: null,
  size_code: null,
  quantity: 50,
  unit_price: 21.5,
  historical_unit_price: 18,
  catalog_minimum_quantity: 25,
  catalog_available_stock: 300,
};

describe('ReorderCatalogValidityBanner', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Objeto novo a cada consulta, como o cliente real: é o que dispara a recarga dos itens.
    mocks.maybeSingle.mockImplementation(async () => ({
      data: {
        reorder_source_order_id: 'pedido-1',
        reorder_source_quote_id: null,
        catalog_revalidated_at: '2026-09-27T12:00:00.000Z',
        catalog_valid_until: '2026-09-27T12:05:00.000Z',
        catalog_stock_is_reserved: false,
        reorder_price_changed_items: 1,
      },
      error: null,
    }));
    mocks.revalidate.mockResolvedValue({
      catalogValidUntil: '2099-09-27T12:05:00.000Z',
      priceChangedItems: 1,
      stockIsReserved: false,
    });
    mocks.items.mockResolvedValue({ data: [changedItem], error: null });
  });

  it('lista preço antigo, novo, quantidade, mínimo e estoque de cada item alterado', async () => {
    render(<ReorderCatalogValidityBanner quoteId="quote-1" />);

    const row = await screen.findByRole('listitem');
    expect(row).toHaveTextContent(
      /Caneca térmica: preço antigo R\$\s18,00, novo R\$\s21,50 · quantidade 50 · mínimo 25 · estoque 300/,
    );
    expect(mocks.itemsFilter).toHaveBeenCalledWith('quote_id', 'quote-1');
    expect(mocks.itemsFilter).toHaveBeenCalledWith('price_changed', true);
  });

  it('distingue variantes do mesmo produto por cor e tamanho', async () => {
    mocks.items.mockResolvedValue({
      data: [
        { ...changedItem, color_name: 'Azul', size_code: 'P' },
        { ...changedItem, id: 'item-2', color_name: 'Preto', size_code: null, unit_price: 23 },
      ],
      error: null,
    });
    render(<ReorderCatalogValidityBanner quoteId="quote-1" />);

    const [blue, black] = await screen.findAllByRole('listitem');
    expect(blue).toHaveTextContent(
      /Caneca térmica \(Azul · P\): preço antigo R\$\s18,00, novo R\$\s21,50/,
    );
    expect(black).toHaveTextContent(
      /Caneca térmica \(Preto\): preço antigo R\$\s18,00, novo R\$\s23,00/,
    );
  });

  it('avisa que reconsultar substitui o que foi salvo quando há contagem sem detalhe', async () => {
    mocks.items.mockResolvedValue({ data: [], error: null });
    render(<ReorderCatalogValidityBanner quoteId="quote-1" />);

    expect(
      await screen.findByText(/indisponível para este acesso ou apagado por um salvamento/i),
    ).toHaveTextContent(/substitui quantidade, preço e personalização salvos/i);
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('não sugere reconsulta sem detalhe quando a versão é somente leitura', async () => {
    mocks.items.mockResolvedValue({ data: [], error: null });
    render(<ReorderCatalogValidityBanner quoteId="quote-1" canRevalidate={false} />);

    expect(await screen.findByText(/apagado por um salvamento/i)).not.toHaveTextContent(
      /reconsultar/i,
    );
  });

  it('mostra carregamento e, na falha, permite tentar novamente', async () => {
    mocks.items.mockResolvedValueOnce({ data: null, error: { message: 'falhou' } });
    render(<ReorderCatalogValidityBanner quoteId="quote-1" />);

    fireEvent.click(await screen.findByRole('button', { name: /tentar novamente/i }));

    expect(screen.getByRole('status')).toHaveTextContent(/carregando itens/i);
    expect(await screen.findByText('Caneca térmica')).toBeInTheDocument();
  });

  it('recarrega os itens depois de reconsultar', async () => {
    mocks.items
      .mockResolvedValueOnce({ data: [], error: null })
      .mockResolvedValue({ data: [changedItem], error: null });
    render(<ReorderCatalogValidityBanner quoteId="quote-1" />);
    await screen.findByText(/apagado por um salvamento/i);

    fireEvent.click(screen.getByRole('button', { name: /reconsultar agora/i }));

    expect(await screen.findByText('Caneca térmica')).toBeInTheDocument();
  });

  it('não busca itens quando nenhum mudou de preço', async () => {
    const { data } = await mocks.maybeSingle();
    mocks.maybeSingle.mockResolvedValue({
      data: { ...data, reorder_price_changed_items: 0 },
      error: null,
    });
    render(<ReorderCatalogValidityBanner quoteId="quote-1" />);

    await screen.findByTestId('reorder-catalog-validity');
    expect(mocks.items).not.toHaveBeenCalled();
  });

  it('explica validade, mudança de preço e ausência de reserva', async () => {
    render(<ReorderCatalogValidityBanner quoteId="quote-1" />);

    expect(await screen.findByText('Revalide preço e disponibilidade')).toBeInTheDocument();
    expect(screen.getByText(/não reserva estoque no fornecedor/i)).toBeInTheDocument();
    expect(screen.getByText(/1 item\(ns\) mudaram de preço/i)).toBeInTheDocument();
  });

  it('reconsulta o servidor e atualiza a tela somente depois da confirmação', async () => {
    const onRevalidated = vi.fn();
    render(<ReorderCatalogValidityBanner quoteId="quote-1" onRevalidated={onRevalidated} />);

    fireEvent.click(await screen.findByRole('button', { name: /reconsultar agora/i }));

    await waitFor(() => {
      expect(mocks.revalidate).toHaveBeenCalledWith('quote-1');
      expect(onRevalidated).toHaveBeenCalledTimes(1);
    });
  });

  it('protege alterações locais ainda não salvas', async () => {
    render(<ReorderCatalogValidityBanner quoteId="quote-1" hasUnsavedChanges />);

    expect(await screen.findByText(/salve ou descarte as alterações locais/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reconsultar agora/i })).toBeDisabled();
  });

  it('não revalida uma versão histórica ou somente leitura', async () => {
    render(<ReorderCatalogValidityBanner quoteId="quote-1" canRevalidate={false} />);

    expect(await screen.findByText(/reabra a versão vigente/i)).toBeInTheDocument();
    const button = screen.getByRole('button', { name: /reconsultar agora/i });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });
});
