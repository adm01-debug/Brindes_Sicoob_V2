/**
 * Contrato da camada de cálculo de personalização.
 *
 * `pricing.service` está fora do caminho da UI (o simulador usa
 * `fn_get_customization_price`), mas é a única implementação do cálculo por
 * faixa em cima de `tecnica_gravacao`. Sem contrato, ela apodrece em silêncio e
 * qualquer religação futura entrega preço errado. Este teste fixa o
 * comportamento: escolha de faixa, setup/manuseio, ordenação por preço e
 * validação de entrada.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  findBestMatch: vi.fn(),
  findTechniqueNames: vi.fn(),
}));

vi.mock('@/lib/personalization/repositories/priceTable.repository', () => {
  const repo = {
    findBestMatch: mocks.findBestMatch,
    findTechniqueNames: mocks.findTechniqueNames,
  };
  return { PriceTableRepository: repo, default: repo };
});

import {
  calculatePricing,
  comparePricing,
  findBestTechnique,
  calculateQuantitySavings,
} from '@/lib/personalization/services/pricing.service';
import type { TabelaPrecoTecnica } from '@/types/tecnica-unificada';

function tabela(over: Partial<TabelaPrecoTecnica> = {}): TabelaPrecoTecnica {
  return {
    id: 'tab-1',
    codigoTabela: 'TAB',
    codigoTabelaOpcao: 'TAB-01',
    codigoServico: null,
    nomeTecnica: 'Serigrafia',
    tecnicaId: 'tec-1',
    maxCores: 4,
    larguraMaxCm: 30,
    alturaMaxCm: 20,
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
      { faixa: 3, quantidadeMinima: 1000, precoUnitario: 1.5, slaDias: 15 },
    ],
    fornecedorId: null,
    organizacaoId: null,
    fonte: 'teste',
    ativo: true,
    criadoEm: '2026-01-01',
    atualizadoEm: '2026-01-01',
    ...over,
  };
}

describe('pricing.service: cálculo por faixa', () => {
  beforeEach(() => {
    mocks.findBestMatch.mockReset();
    mocks.findTechniqueNames.mockReset();
  });

  it('usa a faixa da quantidade pedida e soma setup e manuseio', async () => {
    mocks.findBestMatch.mockResolvedValue(tabela());
    const r = await calculatePricing({ techniqueName: 'Serigrafia', quantity: 600, colors: 1 });
    expect(r.success).toBe(true);
    expect(r.data?.tierUsed).toBe(2);
    expect(r.data?.unitPrice).toBe(2);
    expect(r.data?.subtotal).toBe(1200);
    expect(r.data?.grandTotal).toBe(1260);
    expect(r.data?.setupPrice).toBe(50);
    expect(r.data?.handlingPrice).toBe(10);
  });

  it('quantidade abaixo do mínimo cai na primeira faixa, não em preço zero', async () => {
    mocks.findBestMatch.mockResolvedValue(tabela());
    const r = await calculatePricing({ techniqueName: 'Serigrafia', quantity: 10, colors: 1 });
    expect(r.data?.tierUsed).toBe(1);
    expect(r.data?.unitPrice).toBe(2.5);
    expect(r.data?.subtotal).toBe(25);
  });

  it('quantidade inválida falha antes de consultar a tabela', async () => {
    const r = await calculatePricing({ techniqueName: 'Serigrafia', quantity: 0, colors: 1 });
    expect(r.success).toBe(false);
    expect(r.error).toBeTruthy();
    expect(mocks.findBestMatch).not.toHaveBeenCalled();
  });

  it('sem tabela para a técnica devolve erro explicativo, não preço zero', async () => {
    mocks.findBestMatch.mockResolvedValue(null);
    const r = await calculatePricing({ techniqueName: 'Inexistente', quantity: 500, colors: 1 });
    expect(r.success).toBe(false);
    expect(r.error).toContain('Nenhuma tabela');
  });
});

describe('pricing.service: comparação entre técnicas', () => {
  beforeEach(() => {
    mocks.findBestMatch.mockReset();
    mocks.findTechniqueNames.mockReset();
  });

  it('ordena do mais barato para o mais caro e destaca o melhor', async () => {
    mocks.findTechniqueNames.mockResolvedValue(['Laser', 'Serigrafia']);
    mocks.findBestMatch.mockImplementation(async ({ techniqueName }: { techniqueName: string }) =>
      techniqueName === 'Laser'
        ? tabela({ id: 'tab-laser', nomeTecnica: 'Laser', precoSetup: 0, precoManuseio: 0,
            faixas: [{ faixa: 1, quantidadeMinima: 100, precoUnitario: 4, slaDias: 3 }] })
        : tabela({ id: 'tab-ser', nomeTecnica: 'Serigrafia', precoSetup: 0, precoManuseio: 0,
            faixas: [{ faixa: 1, quantidadeMinima: 100, precoUnitario: 1, slaDias: 7 }] }),
    );

    const c = await comparePricing({ quantity: 100, colors: 1 });
    expect(c.techniques.map((t) => t.techniqueName)).toEqual(['Serigrafia', 'Laser']);

    const best = await findBestTechnique({ quantity: 100, colors: 1 });
    expect(best?.techniqueName).toBe('Serigrafia');
  });

  it('economia por volume usa a mesma tabela nas duas quantidades', async () => {
    mocks.findBestMatch.mockResolvedValue(tabela({ precoSetup: 0, precoManuseio: 0 }));
    const s = await calculateQuantitySavings({
      techniqueName: 'Serigrafia',
      currentQuantity: 100,
      targetQuantity: 1000,
      colors: 1,
    });
    expect(s?.currentPrice.unitPrice).toBe(2.5);
    expect(s?.targetPrice.unitPrice).toBe(1.5);
    expect(s?.savings.percentOff).toBeGreaterThan(0);
  });
});
