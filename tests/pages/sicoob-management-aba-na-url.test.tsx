import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';

vi.mock('@/pages/admin/sicoob/tabs/CooperativasTab', () => ({ CooperativasTab: () => <div>conteudo-cooperativas</div> }));
vi.mock('@/pages/admin/sicoob/tabs/PAsTab', () => ({ PAsTab: () => <div>conteudo-pas</div> }));
vi.mock('@/pages/admin/sicoob/tabs/BudgetsTab', () => ({ BudgetsTab: () => <div>conteudo-verbas</div> }));
vi.mock('@/pages/admin/sicoob/tabs/UserAssignmentTab', () => ({ UserAssignmentTab: () => <div>conteudo-vinculos</div> }));
vi.mock('@/pages/admin/sicoob/tabs/NotificationSettingsTab', () => ({ NotificationSettingsTab: () => <div>conteudo-alertas</div> }));
vi.mock('@/pages/admin/sicoob/tabs/ApprovalDelegationsTab', () => ({ ApprovalDelegationsTab: () => <div>conteudo-delegacoes</div> }));
vi.mock('@/pages/admin/sicoob/tabs/ApprovalPolicyTab', () => ({ ApprovalPolicyTab: () => <div>conteudo-politicas</div> }));

import SicoobManagementPage from '@/pages/admin/sicoob/SicoobManagementPage';

function SondaUrl() {
  const { search } = useLocation();
  return <span data-testid="url">{search}</span>;
}

function renderizar(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <SicoobManagementPage />
      <SondaUrl />
    </MemoryRouter>,
  );
}

describe('Gestão Sicoob — aba viva na URL (FE-006)', () => {
  it('abre a aba padrão quando não há ?aba=', () => {
    renderizar('/admin/sicoob');
    expect(screen.getByText('conteudo-cooperativas')).toBeTruthy();
    expect(screen.queryByText('conteudo-pas')).toBeNull();
  });

  it('link direto ?aba=pas abre a aba de Postos de Atendimento', () => {
    renderizar('/admin/sicoob?aba=pas');
    expect(screen.getByText('conteudo-pas')).toBeTruthy();
    expect(screen.queryByText('conteudo-cooperativas')).toBeNull();
  });

  it('valor inválido cai na aba padrão em vez de tela vazia', () => {
    renderizar('/admin/sicoob?aba=nao-existe');
    expect(screen.getByText('conteudo-cooperativas')).toBeTruthy();
  });

  it('clicar numa aba grava ?aba= na URL e preserva o resto da query', () => {
    renderizar('/admin/sicoob?origem=menu');
    fireEvent.mouseDown(screen.getByRole('tab', { name: /verbas/i }), { button: 0, ctrlKey: false });
    fireEvent.click(screen.getByRole('tab', { name: /verbas/i }));
    expect(screen.getByTestId('url').textContent).toContain('aba=budgets');
    expect(screen.getByTestId('url').textContent).toContain('origem=menu');
  });
});
