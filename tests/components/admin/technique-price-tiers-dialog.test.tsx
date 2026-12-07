/**
 * As faixas de preço oficiais da técnica ficavam só no catálogo de origem.
 * A tela de técnicas mostrava setup/manuseio e quantidade mínima, nunca o preço
 * unitário por faixa. O diálogo lê `customization_price_tables` pelo
 * `PriceTableRepository` (camada que estava órfã).
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({ findByTechniqueName: vi.fn() }));

vi.mock('@/lib/personalization/repositories/priceTable.repository', () => {
  const repo = { findByTechniqueName: mocks.findByTechniqueName };
  return { PriceTableRepository: repo, default: repo };
});

import { TechniquePriceTiersDialog } from '@/components/admin/techniques-manager/TechniquePriceTiersDialog';

function renderDialog() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TechniquePriceTiersDialog tecnica={{ id: 'tec-1', nome: 'Serigrafia' }} onOpenChange={() => {}} />
    </QueryClientProvider>,
  );
}

describe('TechniquePriceTiersDialog: faixas oficiais da técnica', () => {
  beforeEach(() => {
    cleanup();
    mocks.findByTechniqueName.mockReset();
  });

  it('lista as faixas com preço unitário e prazo', async () => {
    mocks.findByTechniqueName.mockResolvedValue([
      {
        id: 'tab-1',
        codigoTabela: 'TAB',
        codigoTabelaOpcao: 'TAB-01',
        codigoServico: null,
        nomeTecnica: 'Serigrafia',
        tecnicaId: 'tec-1',
        maxCores: 4,
        larguraMaxCm: null,
        alturaMaxCm: null,
        areaMinCm2: null,
        areaMaxCm2: null,
        precoPorCor: false,
        precoPorArea: false,
        precoPorPontos: false,
        precoSetup: 50,
        precoManuseio: 10,
        faixas: [
          { faixa: 1, quantidadeMinima: 100, precoUnitario: 2.5, slaDias: 7 },
          { faixa: 2, quantidadeMinima: 500, precoUnitario: 2, slaDias: 10 },
        ],
        fornecedorId: null,
        organizacaoId: null,
        fonte: null,
        ativo: true,
        criadoEm: '2026-01-01',
        atualizadoEm: '2026-01-01',
      },
    ]);

    renderDialog();

    expect(await screen.findByTestId('faixas-tabelas')).toBeTruthy();
    expect(screen.getByText('TAB-01')).toBeTruthy();
    expect(screen.getByText('500 un.')).toBeTruthy();
    expect(screen.getByText('10 dias')).toBeTruthy();
    expect(mocks.findByTechniqueName).toHaveBeenCalledWith('Serigrafia');
  });

  it('sem tabela ativa explica o vazio em vez de mostrar tabela falsa', async () => {
    mocks.findByTechniqueName.mockResolvedValue([]);
    renderDialog();
    expect(await screen.findByTestId('faixas-vazio')).toBeTruthy();
  });
});
