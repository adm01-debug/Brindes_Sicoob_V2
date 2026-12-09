import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';

const useLegado = vi.fn();
const refetch = vi.fn();

vi.mock('@/hooks/useEstruturaLegada', async () => {
  const real = await vi.importActual<typeof import('@/hooks/useEstruturaLegada')>('@/hooks/useEstruturaLegada');
  return { ...real, useEstruturaLegada: () => useLegado() };
});

import AdminEstruturaLegadaPage from '@/pages/admin/AdminEstruturaLegadaPage';

const estado = (parcial: Record<string, unknown>) => ({
  data: undefined,
  isLoading: false,
  isError: false,
  error: null,
  isFetching: false,
  refetch,
  ...parcial,
});

const tabela = (nome: string, extra: Record<string, unknown> = {}) => ({
  tabela: nome,
  substituta: nome === 'pontos_atendimento' ? 'postos_atendimento' : 'cooperativas',
  linhas: 0,
  dependentes_fk: 0,
  dependentes_views: 0,
  vazia_sem_dependentes: true,
  ...extra,
});

function renderPage() {
  return render(
    <HelmetProvider>
      <MemoryRouter>
        <AdminEstruturaLegadaPage />
      </MemoryRouter>
    </HelmetProvider>,
  );
}

beforeEach(() => {
  useLegado.mockReset();
  refetch.mockReset();
});

describe('AdminEstruturaLegadaPage', () => {
  it('mostra o carregamento', () => {
    useLegado.mockReturnValue(estado({ isLoading: true }));
    renderPage();
    expect(screen.getByRole('status', { name: 'Carregando reconciliação' })).toBeInTheDocument();
  });

  it('mostra o erro e permite tentar de novo', () => {
    useLegado.mockReturnValue(estado({ isError: true, error: new Error('acesso negado') }));
    renderPage();
    expect(screen.getByText('Não foi possível carregar a reconciliação')).toBeInTheDocument();
    expect(screen.getByText('acesso negado')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('estado vazio: tabelas legadas vazias e sem dependentes, nenhuma divergência', () => {
    useLegado.mockReturnValue(
      estado({
        data: {
          gerado_em: '2026-12-09T12:00:00Z',
          modelo_atual: { centrais: 7, cooperativas: 2, postos: 3 },
          tabelas: [tabela('pa_singularidades'), tabela('pontos_atendimento'), tabela('singulares')],
          divergencias_total: 0,
          divergencias: [],
        },
      }),
    );
    renderPage();
    expect(screen.getAllByText('Vazia e sem dependentes')).toHaveLength(3);
    expect(screen.getByText(/Nenhuma divergência/)).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Abrir cadastro' }).map((a) => a.getAttribute('href'))).toEqual([
      '/admin/centrais',
      '/admin/singulares',
      '/admin/pas',
    ]);
  });

  it('lista divergências com a situação em português e o total quando truncado', () => {
    useLegado.mockReturnValue(
      estado({
        data: {
          gerado_em: '2026-12-09T12:00:00Z',
          modelo_atual: { centrais: 1, cooperativas: 1, postos: 1 },
          tabelas: [tabela('singulares', { linhas: 3, vazia_sem_dependentes: false }), tabela('pontos_atendimento', { dependentes_fk: 1, vazia_sem_dependentes: false })],
          divergencias_total: 250,
          divergencias: [
            { tabela: 'singulares', id: 'a', nome: 'Outra', codigo: 'X9', situacao: 'sem_equivalente' },
            { tabela: 'singulares', id: 'b', nome: null, codigo: null, situacao: 'codigo_ausente' },
          ],
        },
      }),
    );
    renderPage();
    expect(screen.getByText('Tem dados: reconciliar')).toBeInTheDocument();
    expect(screen.getByText('Vazia, com dependentes')).toBeInTheDocument();
    expect(screen.getByText('Sem equivalente no modelo atual')).toBeInTheDocument();
    expect(screen.getByText('Sem código')).toBeInTheDocument();
    expect(screen.getByText('X9')).toBeInTheDocument();
    expect(screen.getByText('Mostrando 2 de 250 divergências.')).toBeInTheDocument();
  });

  it('não oferece nenhuma ação de escrita: só Atualizar e Tentar novamente', () => {
    useLegado.mockReturnValue(
      estado({
        data: {
          gerado_em: '',
          modelo_atual: { centrais: 0, cooperativas: 0, postos: 0 },
          tabelas: [],
          divergencias_total: 0,
          divergencias: [],
        },
      }),
    );
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Atualizar' }));
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Atualizar']);
  });
});
