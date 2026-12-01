/**
 * ADM-34 — selo de origem do dado do BI 360.
 *
 * Os quatro estados precisam ser mutuamente exclusivos e nessa precedência:
 * simulado vence tudo (modo de demonstração), falha de consulta vem antes de
 * "sem pedidos" (são decisões diferentes para o vendedor) e só sobra "dados
 * reais" quando a consulta deu certo e há histórico.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BIDataSourceBadge, biDataSourceKind } from '@/components/bi/BIDataSourceBadge';

describe('biDataSourceKind', () => {
  it('simulado tem precedência sobre falha e sobre histórico vazio', () => {
    expect(biDataSourceKind({ isMock: true, isUnavailable: true, hasData: false })).toBe('simulado');
    expect(biDataSourceKind({ isMock: true, isUnavailable: false, hasData: true })).toBe('simulado');
  });

  it('falha de consulta não é "sem pedidos"', () => {
    expect(biDataSourceKind({ isMock: false, isUnavailable: true, hasData: false })).toBe('indisponivel');
    expect(biDataSourceKind({ isMock: false, isUnavailable: false, hasData: false })).toBe('sem-pedidos');
  });

  it('dado real só quando a consulta deu certo e há histórico', () => {
    expect(biDataSourceKind({ isMock: false, isUnavailable: false, hasData: true })).toBe('real');
  });
});

describe('BIDataSourceBadge', () => {
  it('anuncia dado simulado', () => {
    render(<BIDataSourceBadge isMock isUnavailable={false} hasData />);
    const badge = screen.getByTestId('bi-data-source-badge');
    expect(badge.dataset.source).toBe('simulado');
    expect(badge.textContent).toMatch(/Dados simulados/i);
  });

  it('anuncia histórico indisponível em vez de histórico vazio', () => {
    render(<BIDataSourceBadge isMock={false} isUnavailable hasData={false} />);
    const badge = screen.getByTestId('bi-data-source-badge');
    expect(badge.dataset.source).toBe('indisponivel');
    expect(badge.textContent).toMatch(/Histórico indisponível/i);
    expect(badge.textContent).not.toMatch(/Sem pedidos/i);
  });

  it('anuncia histórico vazio', () => {
    render(<BIDataSourceBadge isMock={false} isUnavailable={false} hasData={false} />);
    expect(screen.getByTestId('bi-data-source-badge').textContent).toMatch(/Sem pedidos no histórico/i);
  });

  it('no caminho real aparece por padrão e desaparece com somenteQuandoRelevante', () => {
    const { unmount } = render(<BIDataSourceBadge isMock={false} isUnavailable={false} hasData />);
    expect(screen.getByTestId('bi-data-source-badge').textContent).toMatch(/Dados dos pedidos/i);
    unmount();

    render(<BIDataSourceBadge isMock={false} isUnavailable={false} hasData somenteQuandoRelevante />);
    expect(screen.queryByTestId('bi-data-source-badge')).toBeNull();
  });

  it('somenteQuandoRelevante não esconde simulado nem indisponível', () => {
    const { unmount } = render(<BIDataSourceBadge isMock isUnavailable={false} hasData somenteQuandoRelevante />);
    expect(screen.getByTestId('bi-data-source-badge').dataset.source).toBe('simulado');
    unmount();

    render(<BIDataSourceBadge isMock={false} isUnavailable hasData={false} somenteQuandoRelevante />);
    expect(screen.getByTestId('bi-data-source-badge').dataset.source).toBe('indisponivel');
  });
});
