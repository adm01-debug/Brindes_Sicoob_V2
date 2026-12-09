import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NotificationWebhook, NotificationWebhookLog } from '@/hooks/useNotificationWebhooks';

const mocks = vi.hoisted(() => ({
  lista: vi.fn(),
  criar: vi.fn(),
  alternar: vi.fn(),
  excluir: vi.fn(),
  testar: vi.fn(),
  logs: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('sonner', () => ({ toast: { success: mocks.toastSuccess, error: mocks.toastError } }));
vi.mock('@/components/admin/connections/EventsMultiSelect', () => ({
  EventsMultiSelect: ({ onChange }: { onChange: (e: string[]) => void }) => (
    <button type="button" onClick={() => onChange(['quote.created'])}>escolher-evento</button>
  ),
}));
vi.mock('@/hooks/useNotificationWebhooks', () => ({
  useNotificationWebhooks: () => mocks.lista(),
  useCreateNotificationWebhook: () => ({ mutate: mocks.criar, isPending: false }),
  useToggleNotificationWebhook: () => ({ mutate: mocks.alternar, isPending: false }),
  useDeleteNotificationWebhook: () => ({ mutate: mocks.excluir, isPending: false }),
  useTestNotificationWebhook: () => ({ mutate: mocks.testar, isPending: false }),
  useNotificationWebhookLogs: (o: unknown) => mocks.logs(o),
}));

import { NotificationWebhooksPanel } from '@/components/admin/connections/NotificationWebhooksPanel';

type Chamadas = { mock: { calls: unknown[][] } };
const primeiroArg = (fn: Chamadas) => (fn.mock.calls[0] ?? [])[0];
const opcoes = (fn: Chamadas) =>
  (fn.mock.calls[0] ?? [])[1] as { onSuccess: (valor: unknown) => void; onError: (erro: unknown) => void };

const destino = (extra: Partial<NotificationWebhook> = {}): NotificationWebhook => ({
  id: 'd1', user_id: 'u1', system: 'crm', name: 'CRM Vendas',
  url: 'https://crm.exemplo.com/webhooks/segredo-no-caminho?token=xyz',
  events: ['quote.created', 'order.created'], is_active: true, max_retries: 3, retry_delay_seconds: 10,
  last_triggered_at: null, total_calls: 5, failed_calls: 2, created_at: '2026-12-01T00:00:00Z',
  secret_ref: 'OUTBOUND_WEBHOOK_SECRET_NOTIF_ABCDEFGHIJ', consecutive_failures: 0,
  auto_disabled_at: null, auto_disabled_reason: null, updated_at: '2026-12-01T00:00:00Z', ...extra,
});

const lista = (extra: Record<string, unknown>) => ({ data: undefined, isLoading: false, isError: false, error: null, refetch: vi.fn(), ...extra });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.lista.mockReturnValue(lista({ data: [destino()] }));
  mocks.logs.mockReturnValue({ data: undefined, isLoading: false, isError: false, error: null, refetch: vi.fn(), isFetching: false });
});

describe('NotificationWebhooksPanel: estados', () => {
  it('carregando: mostra esqueleto, sem lista nem aviso de vazio', () => {
    mocks.lista.mockReturnValue(lista({ isLoading: true }));
    render(<NotificationWebhooksPanel />);
    expect(screen.getByTestId('destinos-carregando')).toBeTruthy();
    expect(screen.queryByText('Nenhum destino cadastrado.')).toBeNull();
  });

  it('erro: mostra a mensagem e deixa tentar de novo', () => {
    const refetch = vi.fn();
    mocks.lista.mockReturnValue(lista({ isError: true, error: new Error('permission denied'), refetch }));
    render(<NotificationWebhooksPanel />);
    expect(screen.getByRole('alert').textContent).toContain('permission denied');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(refetch).toHaveBeenCalled();
  });

  it('vazio: convida a cadastrar o primeiro destino', () => {
    mocks.lista.mockReturnValue(lista({ data: [] }));
    render(<NotificationWebhooksPanel />);
    expect(screen.getByText('Nenhum destino cadastrado.')).toBeTruthy();
    expect(screen.getByRole('button', { name: /cadastrar o primeiro destino/i })).toBeTruthy();
  });

  it('no limite de 30 destinos o botão de novo fica desabilitado', () => {
    mocks.lista.mockReturnValue(lista({ data: Array.from({ length: 30 }, (_, i) => destino({ id: `d${i}` })) }));
    render(<NotificationWebhooksPanel />);
    expect((screen.getByRole('button', { name: /novo destino/i }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('NotificationWebhooksPanel: lista', () => {
  it('mostra URL só pelo domínio e o nome do segredo, nunca valor de segredo', () => {
    render(<NotificationWebhooksPanel />);
    const linha = screen.getByTestId('destino-notificacao');
    expect(within(linha).getByText('https://crm.exemplo.com/…')).toBeTruthy();
    expect(linha.textContent).not.toContain('segredo-no-caminho');
    expect(linha.textContent).not.toContain('token=xyz');
    expect(linha.textContent).toContain('OUTBOUND_WEBHOOK_SECRET_NOTIF_ABCDEFGHIJ');
    expect(linha.textContent).toContain('✓ 3 · ✗ 2');
  });

  it('destino sem segredo avisa que não assina; auto-desativado mostra o motivo', () => {
    mocks.lista.mockReturnValue(lista({ data: [destino({ secret_ref: null, is_active: false, auto_disabled_at: 'x', auto_disabled_reason: '5 falhas consecutivas (circuit breaker)', consecutive_failures: 5 })] }));
    render(<NotificationWebhooksPanel />);
    expect(screen.getByText('Sem assinatura')).toBeTruthy();
    expect(screen.getByText('Desativado (auto)')).toBeTruthy();
    expect(screen.getByText('5 falhas consecutivas (circuit breaker)')).toBeTruthy();
  });

  it('o interruptor ativa/desativa pelo hook', () => {
    render(<NotificationWebhooksPanel />);
    fireEvent.click(screen.getByRole('switch', { name: 'Desativar CRM Vendas' }));
    expect(primeiroArg(mocks.alternar)).toEqual({ id: 'd1', ativo: false });
  });

  it('Testar dispara o primeiro evento inscrito e avisa o resultado', () => {
    render(<NotificationWebhooksPanel />);
    fireEvent.click(screen.getByRole('button', { name: /testar/i }));
    expect(primeiroArg(mocks.testar)).toEqual({ id: 'd1', evento: 'quote.created' });
    opcoes(mocks.testar).onSuccess({ ok: true, success: true, status_code: 200 });
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Teste entregue (HTTP 200)', expect.anything());
    opcoes(mocks.testar).onSuccess({ ok: true, success: false, status_code: 500 });
    expect(mocks.toastError).toHaveBeenCalledWith('Teste não entregue', expect.objectContaining({ description: 'HTTP 500' }));
  });

  it('Excluir pede confirmação antes de chamar o hook', async () => {
    render(<NotificationWebhooksPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Excluir CRM Vendas' }));
    expect(mocks.excluir).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'Remover' }));
    expect(primeiroArg(mocks.excluir)).toBe('d1');
  });

  it('Entregas abre o histórico do destino (estado vazio explicado)', async () => {
    mocks.logs.mockReturnValue({ data: { logs: [], totalCount: 0, totalPages: 1 }, isLoading: false, isError: false, error: null, refetch: vi.fn(), isFetching: false });
    render(<NotificationWebhooksPanel />);
    fireEvent.click(screen.getByRole('button', { name: /entregas/i }));
    expect(await screen.findByText(/Nenhuma entrega registrada/)).toBeTruthy();
    expect(mocks.logs).toHaveBeenCalledWith(expect.objectContaining({ webhookId: 'd1', somenteFalhas: false, page: 1 }));
  });
});

describe('NotificationWebhooksPanel: novo destino', () => {
  async function abrir() {
    render(<NotificationWebhooksPanel />);
    fireEvent.click(screen.getByRole('button', { name: /novo destino/i }));
    return screen.findByLabelText('Nome');
  }

  it('formulário vazio mostra erros e não chama o hook', async () => {
    await abrir();
    fireEvent.click(screen.getByRole('button', { name: 'Criar destino' }));
    expect(await screen.findByText('Informe o nome')).toBeTruthy();
    expect(screen.getByText('Escolha ao menos um evento')).toBeTruthy();
    expect(mocks.criar).not.toHaveBeenCalled();
  });

  it('URL http é recusada no formulário', async () => {
    fireEvent.change(await abrir(), { target: { value: 'CRM' } });
    fireEvent.change(screen.getByLabelText('Sistema de destino'), { target: { value: 'crm' } });
    fireEvent.change(screen.getByLabelText('URL'), { target: { value: 'http://crm.exemplo.com' } });
    fireEvent.click(screen.getByText('escolher-evento'));
    fireEvent.click(screen.getByRole('button', { name: 'Criar destino' }));
    expect(await screen.findByText('A URL precisa começar com https://')).toBeTruthy();
    expect(mocks.criar).not.toHaveBeenCalled();
  });

  it('formulário válido envia os valores normalizados e avisa o nome do segredo', async () => {
    fireEvent.change(await abrir(), { target: { value: ' CRM ' } });
    fireEvent.change(screen.getByLabelText('Sistema de destino'), { target: { value: 'CRM' } });
    fireEvent.change(screen.getByLabelText('URL'), { target: { value: 'https://crm.exemplo.com/h' } });
    fireEvent.click(screen.getByText('escolher-evento'));
    fireEvent.click(screen.getByRole('button', { name: 'Criar destino' }));

    await waitFor(() => expect(mocks.criar).toHaveBeenCalled());
    expect(primeiroArg(mocks.criar)).toEqual({
      name: 'CRM', system: 'crm', url: 'https://crm.exemplo.com/h', events: ['quote.created'],
      assinar: true, max_retries: 3, retry_delay_seconds: 60,
    });
    opcoes(mocks.criar).onSuccess(destino());
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Destino criado', expect.objectContaining({ description: expect.stringContaining('OUTBOUND_WEBHOOK_SECRET_NOTIF_ABCDEFGHIJ') }));
  });

  it('erro do banco vira aviso, sem fechar o formulário', async () => {
    fireEvent.change(await abrir(), { target: { value: 'CRM' } });
    fireEvent.change(screen.getByLabelText('Sistema de destino'), { target: { value: 'crm' } });
    fireEvent.change(screen.getByLabelText('URL'), { target: { value: 'https://crm.exemplo.com/h' } });
    fireEvent.click(screen.getByText('escolher-evento'));
    fireEvent.click(screen.getByRole('button', { name: 'Criar destino' }));
    await waitFor(() => expect(mocks.criar).toHaveBeenCalled());
    opcoes(mocks.criar).onError(new Error('limite de 30 destinos de notificação atingido'));
    expect(mocks.toastError).toHaveBeenCalledWith('Não foi possível criar o destino', expect.objectContaining({ description: expect.stringContaining('limite de 30') }));
    expect(screen.getByLabelText('Nome')).toBeTruthy();
  });
});

describe('NotificationWebhookLogsDialog (via painel)', () => {
  const log = (extra: Partial<NotificationWebhookLog> = {}): NotificationWebhookLog => ({
    id: 'l1', webhook_id: 'd1', event_type: 'quote.created', payload: { event: 'quote.created', data: { id: 1 } },
    status_code: 500, response_body: 'Internal Error', success: false, attempt_number: 2, duration_ms: 120,
    created_at: '2026-12-09T10:00:00Z', ...extra,
  });

  it('lista tentativas e expande payload e resposta; filtro Falhas volta à página 1', async () => {
    mocks.logs.mockReturnValue({ data: { logs: [log()], totalCount: 1, totalPages: 1 }, isLoading: false, isError: false, error: null, refetch: vi.fn(), isFetching: false });
    render(<NotificationWebhooksPanel />);
    fireEvent.click(screen.getByRole('button', { name: /entregas/i }));
    expect(await screen.findByText('HTTP 500')).toBeTruthy();
    expect(screen.getByText('120 ms')).toBeTruthy();

    fireEvent.click(screen.getByTestId('webhook-log-linha'));
    expect(screen.getByText('Internal Error')).toBeTruthy();
    expect(screen.getByText(/"event": "quote.created"/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Falhas' }));
    expect(mocks.logs).toHaveBeenLastCalledWith(expect.objectContaining({ somenteFalhas: true, page: 1 }));
  });

  it('expansão da linha é acessível por teclado: botão com aria-expanded, Enter abre e Espaço fecha', async () => {
    mocks.logs.mockReturnValue({ data: { logs: [log()], totalCount: 1, totalPages: 1 }, isLoading: false, isError: false, error: null, refetch: vi.fn(), isFetching: false });
    const user = userEvent.setup();
    render(<NotificationWebhooksPanel />);
    fireEvent.click(screen.getByRole('button', { name: /entregas/i }));
    const botao = await screen.findByRole('button', { name: 'Expandir detalhes da entrega' });
    expect(botao.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Internal Error')).toBeNull();

    botao.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByText('Internal Error')).toBeTruthy();
    const aberto = screen.getByRole('button', { name: 'Recolher detalhes da entrega' });
    expect(aberto.getAttribute('aria-expanded')).toBe('true');

    await user.keyboard(' ');
    expect(screen.queryByText('Internal Error')).toBeNull();
    expect(screen.getByRole('button', { name: 'Expandir detalhes da entrega' }).getAttribute('aria-expanded')).toBe('false');
  });

  it('carregando e erro do histórico', async () => {
    mocks.logs.mockReturnValue({ data: undefined, isLoading: true, isError: false, error: null, refetch: vi.fn(), isFetching: true });
    const { unmount } = render(<NotificationWebhooksPanel />);
    fireEvent.click(screen.getByRole('button', { name: /entregas/i }));
    expect(await screen.findByTestId('webhook-logs-carregando')).toBeTruthy();
    unmount();

    mocks.logs.mockReturnValue({ data: undefined, isLoading: false, isError: true, error: new Error('rls negou'), refetch: vi.fn(), isFetching: false });
    render(<NotificationWebhooksPanel />);
    fireEvent.click(screen.getByRole('button', { name: /entregas/i }));
    expect((await screen.findAllByRole('alert')).some((el) => el.textContent?.includes('rls negou'))).toBe(true);
  });
});
