import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';

const canais = vi.fn();
const salvarCanal = vi.fn();
const modelos = vi.fn();
const salvarModelo = vi.fn();
const removerModelo = vi.fn();
const refetch = vi.fn();
const toastOk = vi.fn();
const toastErro = vi.fn();

vi.mock('sonner', () => ({ toast: { success: (m: string) => toastOk(m), error: (m: string) => toastErro(m) } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ isDev: true, isAdmin: true, roles: ['dev'] }) }));
vi.mock('@/hooks/useNotificationChannels', () => ({
  useNotificationChannels: () => canais(),
  useSalvarCanal: () => ({ mutate: salvarCanal, isPending: false }),
}));
vi.mock('@/hooks/useNotificationTemplates', async () => {
  const real = await vi.importActual<typeof import('@/hooks/useNotificationTemplates')>('@/hooks/useNotificationTemplates');
  return {
    ...real,
    useNotificationTemplates: () => modelos(),
    useSalvarModelo: () => ({ mutate: salvarModelo, isPending: false }),
    useRemoverModelo: () => ({ mutate: removerModelo, isPending: false }),
  };
});

import AdminNotificacoesPage from '@/pages/admin/AdminNotificacoesPage';
import { adminRoutes } from '@/routes/config/admin';
import { RBAC_ROUTES } from '@/lib/rbac/route-matrix';
import { navGroups } from '@/components/layout/SidebarReorganized';

const estado = (parcial: Record<string, unknown>) => ({
  data: undefined,
  isLoading: false,
  isError: false,
  refetch,
  ...parcial,
});

function renderPage() {
  return render(
    <HelmetProvider>
      <MemoryRouter>
        <AdminNotificacoesPage />
      </MemoryRouter>
    </HelmetProvider>,
  );
}

const abrirModelos = () => fireEvent.mouseDown(screen.getByRole('tab', { name: 'Modelos' }), { button: 0 });

beforeEach(() => {
  for (const f of [canais, salvarCanal, modelos, salvarModelo, removerModelo, refetch, toastOk, toastErro]) f.mockReset();
  canais.mockReturnValue(estado({ data: [] }));
  modelos.mockReturnValue(estado({ data: [] }));
});

describe('integração da rota', () => {
  it('rota registrada, guarda de admin na matriz e entrada única no menu', () => {
    expect(adminRoutes.map((r) => r.path)).toContain('/admin/notificacoes');
    expect(RBAC_ROUTES.find((r) => r.path === '/admin/notificacoes')).toMatchObject({
      guard: 'AdminRoute',
      rlsHelper: 'is_admin',
    });
    const itens = navGroups
      .flatMap((g) => g.items)
      .flatMap((i) => [i, ...(i.children ?? [])])
      .filter((i) => i.href === '/admin/notificacoes');
    expect(itens).toHaveLength(1);
    expect(itens[0]?.adminOnly).toBe(true);
  });
});

describe('aba Canais', () => {
  it('carregando', () => {
    canais.mockReturnValue(estado({ isLoading: true }));
    renderPage();
    expect(screen.getByLabelText('Carregando canais')).toBeInTheDocument();
  });

  it('erro com nova tentativa', () => {
    canais.mockReturnValue(estado({ isError: true }));
    renderPage();
    expect(screen.getByText('Não foi possível carregar os canais')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('vazio: avisa que os canais seguem ativos e mostra os quatro cartões', () => {
    renderPage();
    expect(screen.getByText('Nenhum canal registrado')).toBeInTheDocument();
    expect(screen.getByLabelText('E-mail ativo')).toBeChecked();
    expect(screen.getByLabelText('Push no navegador ativo')).toBeChecked();
    expect(screen.getByLabelText('WhatsApp ativo')).toBeChecked();
    expect(screen.getByLabelText('WhatsApp ativo')).toBeEnabled();
    expect(screen.getByLabelText('SMS ativo')).toBeDisabled();
  });

  it('desligar o e-mail salva e avisa com toast', () => {
    salvarCanal.mockImplementation((_v, opcoes) => opcoes.onSuccess());
    renderPage();
    fireEvent.click(screen.getByLabelText('E-mail ativo'));
    expect(salvarCanal).toHaveBeenCalledWith({ name: 'email', ativo: false }, expect.any(Object));
    expect(toastOk).toHaveBeenCalledWith('E-mail desativado');
  });

  it('erro ao salvar mostra a mensagem', () => {
    salvarCanal.mockImplementation((_v, opcoes) => opcoes.onError(new Error('permission denied')));
    renderPage();
    fireEvent.click(screen.getByLabelText('Push no navegador ativo'));
    expect(toastErro).toHaveBeenCalledWith('permission denied');
  });

  it('canal desativado aparece como desativado', () => {
    canais.mockReturnValue(estado({ data: [{ id: '1', name: 'email', provider_name: 'resend', is_active: false }] }));
    renderPage();
    expect(screen.getByText('Desativado')).toBeInTheDocument();
    expect(screen.getByLabelText('E-mail ativo')).not.toBeChecked();
  });
});

describe('aba Modelos', () => {
  it('carregando e erro', () => {
    modelos.mockReturnValue(estado({ isLoading: true }));
    const { unmount } = renderPage();
    abrirModelos();
    expect(screen.getByLabelText('Carregando modelos')).toBeInTheDocument();
    unmount();

    modelos.mockReturnValue(estado({ isError: true }));
    renderPage();
    abrirModelos();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('vazio: o evento aparece com o texto padrão do código', () => {
    renderPage();
    abrirModelos();
    expect(screen.getByText('Nenhum modelo personalizado')).toBeInTheDocument();
    expect(screen.getByText('Texto padrão do código')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Personalizar' })).toBeInTheDocument();
  });

  it('editor mostra a pré-visualização com dados de exemplo e salva o modelo', async () => {
    salvarModelo.mockImplementation((_f, opcoes) => opcoes.onSuccess());
    renderPage();
    abrirModelos();
    fireEvent.click(screen.getByRole('button', { name: 'Personalizar' }));

    expect(screen.getByText('Orçamento ORC-2026-0142 sem visualização')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Atenção: {{numero_orcamento}}' } });
    expect(screen.getByText('Atenção: ORC-2026-0142')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Salvar modelo' }));
    expect(salvarModelo).toHaveBeenCalledWith(
      expect.objectContaining({
        system: 'orcamentos',
        event_type: 'followup_sem_visualizacao',
        channel: 'app',
        title_template: 'Atenção: {{numero_orcamento}}',
      }),
      expect.any(Object),
    );
    await waitFor(() => expect(toastOk).toHaveBeenCalledWith('Modelo salvo'));
  });

  it('variável desconhecida bloqueia o salvar e lista o erro', () => {
    renderPage();
    abrirModelos();
    fireEvent.click(screen.getByRole('button', { name: 'Personalizar' }));
    fireEvent.change(screen.getByLabelText('Mensagem'), { target: { value: 'Verba {{verba_pa}}' } });
    expect(screen.getByText(/variável desconhecida \{\{verba_pa\}\}/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salvar modelo' })).toBeDisabled();
  });

  it('modelo salvo: edita com o texto salvo e restaura o padrão só após confirmar', () => {
    modelos.mockReturnValue(
      estado({
        data: [
          {
            id: 'm1',
            system: 'orcamentos',
            event_type: 'followup_sem_visualizacao',
            channel: 'app',
            title_template: 'Meu título {{cliente}}',
            message_template: 'Minha mensagem',
            updated_at: null,
          },
        ],
      }),
    );
    removerModelo.mockImplementation((_id, opcoes) => opcoes.onSuccess());
    renderPage();
    abrirModelos();
    expect(screen.getByText('Modelo personalizado')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(screen.getByLabelText('Título')).toHaveValue('Meu título {{cliente}}');

    fireEvent.click(screen.getByRole('button', { name: 'Restaurar texto padrão' }));
    expect(removerModelo).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(removerModelo).toHaveBeenCalledWith('m1', expect.any(Object));
    expect(toastOk).toHaveBeenCalledWith('Texto padrão restaurado');
  });
});
