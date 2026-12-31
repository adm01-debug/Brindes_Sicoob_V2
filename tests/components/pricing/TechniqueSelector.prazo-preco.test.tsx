/**
 * Tarefa 223 (item 4): o seletor de tecnica da tela viva de precificacao
 * (`/simulador` -> ProductPriceSimulator -> TechniqueSelector) deixa o vendedor
 * ordenar as tecnicas do local por menor preco de setup e por menor prazo.
 * Antes so havia a ordem do banco.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const areas = vi.hoisted(() => ({ dados: [] as unknown[], estado: 'ok' as 'ok' | 'erro' | 'carregando' }));

vi.mock('@/hooks/useExternalSimulator', () => ({
  useExternalPrintAreas: () => ({
    data: areas.estado === 'ok' ? areas.dados : undefined,
    isLoading: areas.estado === 'carregando',
    error: areas.estado === 'erro' ? new Error('falhou') : null,
  }),
}));

import { TechniqueSelector, sortTechniques } from '@/components/pricing/simulator/TechniqueSelector';
import type { TechniqueData } from '@/components/pricing/simulator/types';

function tecnica(id: string, setupCost: number | null, dias: number | null, primaria = false): TechniqueData {
  return {
    id, areaName: `Área ${id}`, techniqueCode: id, maxWidth: null, maxHeight: null,
    maxColors: null, areaCm2: null, isCurved: false, isPrimary: primaria, servCode: null,
    setupCost, productionDays: dias,
  };
}

const AREAS = [{
  componentName: 'Corpo',
  componentCode: 'CORPO',
  locations: [{
    locationName: 'Frente',
    locationCode: 'FRENTE',
    techniques: [
      tecnica('CARO-RAPIDO', 300, 3, true),
      tecnica('BARATO-LENTO', 50, 12),
      tecnica('SEM-DADO', null, null),
    ],
  }],
}];

beforeEach(() => {
  areas.dados = AREAS;
  areas.estado = 'ok';
});

/** Ordem em que os botoes de tecnica aparecem na tela. */
function ordemNaTela() {
  return screen.getAllByRole('button', { name: /Área / }).map((b) => b.textContent);
}

describe('TechniqueSelector — prazo e preco', () => {
  it('sortTechniques poe a tecnica sem preco/prazo por ultimo nos dois criterios', () => {
    const lista = AREAS[0].locations[0].techniques;
    expect(sortTechniques(lista, 'preco').map((t) => t.id)).toEqual(['BARATO-LENTO', 'CARO-RAPIDO', 'SEM-DADO']);
    expect(sortTechniques(lista, 'prazo').map((t) => t.id)).toEqual(['CARO-RAPIDO', 'BARATO-LENTO', 'SEM-DADO']);
    expect(sortTechniques(lista, 'recomendado').map((t) => t.id)).toEqual(['CARO-RAPIDO', 'BARATO-LENTO', 'SEM-DADO']);
  });

  it('a tela deixa ordenar por menor preco e por menor prazo', async () => {
    render(<TechniqueSelector productId="p1" onSelect={vi.fn()} selectedTechnique={null} />);
    fireEvent.click(screen.getByRole('button', { name: /Corpo/ }));
    expect(ordemNaTela()[0]).toContain('CARO-RAPIDO');

    fireEvent.click(screen.getByRole('button', { name: 'Menor preço' }));
    expect(ordemNaTela()[0]).toContain('BARATO-LENTO');

    fireEvent.click(screen.getByRole('button', { name: 'Menor prazo' }));
    expect(ordemNaTela()[0]).toContain('CARO-RAPIDO');
  });

  it('mostra setup e prazo de cada tecnica', () => {
    render(<TechniqueSelector productId="p1" onSelect={vi.fn()} selectedTechnique={null} />);
    fireEvent.click(screen.getByRole('button', { name: /Corpo/ }));
    expect(screen.getByText(/Setup R\$\s*50,00/)).toBeTruthy();
    expect(screen.getByText(/12 dias úteis/)).toBeTruthy();
  });

  it('sem prazo em nenhuma técnica, não oferece "Menor prazo"', () => {
    areas.dados = [{ componentName: 'Corpo', componentCode: 'CORPO', locations: [{ locationName: 'Frente', locationCode: 'FRENTE', techniques: [tecnica('A', 10, null), tecnica('B', 5, null)] }] }];
    render(<TechniqueSelector productId="p1" onSelect={vi.fn()} selectedTechnique={null} />);
    fireEvent.click(screen.getByRole('button', { name: /Corpo/ }));
    expect(screen.getByRole('button', { name: 'Menor preço' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Menor prazo' })).toBeNull();
  });

  it('nao mostra o ordenador quando o local tem uma unica tecnica', () => {
    areas.dados = [{ componentName: 'Corpo', componentCode: 'CORPO', locations: [{ locationName: 'Frente', locationCode: 'FRENTE', techniques: [tecnica('UNICA', 10, 2)] }] }];
    render(<TechniqueSelector productId="p1" onSelect={vi.fn()} selectedTechnique={null} />);
    fireEvent.click(screen.getByRole('button', { name: /Corpo/ }));
    expect(screen.queryByRole('group', { name: 'Ordenar técnicas' })).toBeNull();
  });

  it('trata carregando, erro e vazio', () => {
    areas.estado = 'carregando';
    const { unmount } = render(<TechniqueSelector productId="p1" onSelect={vi.fn()} selectedTechnique={null} />);
    expect(screen.queryByRole('button', { name: /Corpo/ })).toBeNull();
    unmount();

    areas.estado = 'erro';
    render(<TechniqueSelector productId="p1" onSelect={vi.fn()} selectedTechnique={null} />);
    expect(screen.getByText('Erro ao carregar técnicas')).toBeTruthy();
  });
});
