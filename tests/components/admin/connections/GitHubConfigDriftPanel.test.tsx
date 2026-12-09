/**
 * O painel precisa distinguir: nunca conferido, conferindo, falha, em dia,
 * divergente (com confirmação antes de abrir a PR) e PR criada.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  useGitHubConfigDrift: vi.fn(),
  conferirMutate: vi.fn(),
  abrirMutate: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: mocks.toast }));
vi.mock('@/hooks/useGitHubConfigDrift', () => ({ useGitHubConfigDrift: mocks.useGitHubConfigDrift }));

import { GitHubConfigDriftPanel } from '@/components/admin/connections/GitHubConfigDriftPanel';

const EM_DIA = {
  repo: 'o/r',
  branch_padrao: 'main',
  arquivos: [
    { arquivo: 'tsconfig.node.json', status: 'em_dia', problemas: [] },
    { arquivo: 'package.json', status: 'em_dia', problemas: [] },
  ],
};
const DIVERGENTE = {
  repo: 'o/r',
  branch_padrao: 'main',
  arquivos: [
    { arquivo: 'tsconfig.node.json', status: 'divergente', problemas: ['compilerOptions.strict deve ser true'] },
    { arquivo: 'package.json', status: 'em_dia', problemas: [] },
  ],
};

function estado(
  conferir: Record<string, unknown> = {},
  abrir: Record<string, unknown> = {},
) {
  mocks.useGitHubConfigDrift.mockReturnValue({
    conferir: { data: undefined, error: null, isPending: false, mutate: mocks.conferirMutate, ...conferir },
    abrirPr: { data: undefined, error: null, isPending: false, mutate: mocks.abrirMutate, ...abrir },
  });
}

describe('GitHubConfigDriftPanel', () => {
  beforeEach(() => vi.clearAllMocks());

  it('antes da primeira conferência mostra a explicação e nada de PR', () => {
    estado();
    render(<GitHubConfigDriftPanel />);
    expect(screen.getByText(/Nada é alterado até você pedir a PR/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Abrir PR/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Conferir agora' }));
    expect(mocks.conferirMutate).toHaveBeenCalledTimes(1);
  });

  it('carregando desabilita o botão', () => {
    estado({ isPending: true });
    render(<GitHubConfigDriftPanel />);
    expect(screen.getByRole('button', { name: /Conferindo/ })).toBeDisabled();
  });

  it('erro aparece como alerta com a mensagem classificada', () => {
    estado({ error: new Error('O GitHub negou a operação (403).') });
    render(<GitHubConfigDriftPanel />);
    expect(screen.getByRole('alert')).toHaveTextContent('O GitHub negou a operação (403).');
  });

  it('tudo em dia: mostra "Nenhuma divergência" e não oferece PR', () => {
    estado({ data: EM_DIA });
    render(<GitHubConfigDriftPanel />);
    expect(screen.getByText('Nenhuma divergência.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Abrir PR/ })).not.toBeInTheDocument();
  });

  it('divergente: lista o problema e só abre a PR depois da confirmação', () => {
    estado({ data: DIVERGENTE });
    render(<GitHubConfigDriftPanel />);
    expect(screen.getByText('compilerOptions.strict deve ser true')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Abrir PR de correção' }));
    expect(mocks.abrirMutate).not.toHaveBeenCalled();
    expect(screen.getByText(/A branch padrão não é alterada/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Abrir PR' }));
    expect(mocks.abrirMutate).toHaveBeenCalledTimes(1);
  });

  it('PR criada mostra o link; falha ao abrir mostra alerta', () => {
    estado(
      { data: EM_DIA },
      { data: { pr_url: 'https://github.com/o/r/pull/9', pr_numero: 9, branch: 'claude/fix-config-261209-1305', repo: 'o/r', arquivos: [], auditoria_registrada: true } },
    );
    const { unmount } = render(<GitHubConfigDriftPanel />);
    expect(screen.getByRole('link', { name: /claude\/fix-config-261209-1305/ })).toHaveAttribute(
      'href',
      'https://github.com/o/r/pull/9',
    );
    unmount();

    estado({ data: DIVERGENTE }, { error: new Error('Aguarde 5 minutos entre duas PRs de correção.') });
    render(<GitHubConfigDriftPanel />);
    expect(screen.getByRole('alert')).toHaveTextContent('Aguarde 5 minutos');
  });
});
