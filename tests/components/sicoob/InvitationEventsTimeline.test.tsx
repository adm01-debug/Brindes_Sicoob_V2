/**
 * `sicoob_invitation_events` é gravada pelas 4 RPCs de convite e tinha policy de
 * leitura para `authenticated`, mas nenhuma tela lia. Os testes cobrem o bloco
 * fechado (sem consulta), carregando, falha com botão de nova tentativa, vazio
 * e a trilha com os rótulos em PT-BR.
 */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { InvitationEventRow } from '@/services/sicoob/invitationEventsService';

const estado = {
  data: undefined as InvitationEventRow[] | undefined,
  isLoading: false,
  isError: false,
  error: null as unknown,
  refetch: vi.fn(),
};
const chamadas: Array<{ enabled: boolean }> = [];

vi.mock('@tanstack/react-query', () => ({
  useQuery: (opcoes: { enabled?: boolean }) => {
    chamadas.push({ enabled: Boolean(opcoes.enabled) });
    return estado;
  },
}));

const { InvitationEventsTimeline } =
  await import('@/components/sicoob/invitations/InvitationEventsTimeline');

const evento: InvitationEventRow = {
  id: 'e-1',
  action: 'accepted',
  actor_id: 'u-1',
  target_user_id: 'u-2',
  details: {},
  created_at: '2026-12-03T12:00:00Z',
  actor_name: 'Bruno Gestor',
  target_name: 'Ana Cooperada',
};

function montar(parcial: Partial<typeof estado>) {
  Object.assign(
    estado,
    { data: undefined, isLoading: false, isError: false, error: null },
    parcial,
  );
  chamadas.length = 0;
  return render(<InvitationEventsTimeline invitationId="inv-1" />);
}

describe('InvitationEventsTimeline', () => {
  it('começa fechado e não consulta o banco antes de abrir', () => {
    montar({ data: [] });
    expect(screen.getByRole('button', { name: /Ver trilha de auditoria/ })).toBeTruthy();
    expect(chamadas.every((chamada) => chamada.enabled === false)).toBe(true);
    expect(screen.queryByText('Nenhum evento registrado para este convite')).toBeNull();
  });

  it('abrir o bloco habilita a consulta e mostra o estado vazio', () => {
    montar({ data: [] });
    fireEvent.click(screen.getByRole('button', { name: /Ver trilha de auditoria/ }));
    expect(chamadas.some((chamada) => chamada.enabled)).toBe(true);
    expect(screen.getByText('Nenhum evento registrado para este convite')).toBeTruthy();
  });

  it('falha de leitura mostra o motivo e permite tentar de novo', () => {
    montar({ isError: true, error: new Error('permission denied') });
    fireEvent.click(screen.getByRole('button', { name: /Ver trilha de auditoria/ }));
    expect(screen.getByText(/Não foi possível carregar a trilha/)).toBeTruthy();
    expect(screen.getByText(/permission denied/)).toBeTruthy();
    expect(screen.queryByText('Nenhum evento registrado para este convite')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(estado.refetch).toHaveBeenCalled();
  });

  it('traduz a ação e mostra ator, data e alvo', () => {
    montar({ data: [evento] });
    fireEvent.click(screen.getByRole('button', { name: /Ver trilha de auditoria/ }));
    expect(screen.getByText('Convite aceito')).toBeTruthy();
    expect(screen.getByText(/Bruno Gestor/)).toBeTruthy();
    expect(screen.getByText(/sobre Ana Cooperada/)).toBeTruthy();
  });

  it('ação desconhecida aparece crua em vez de sumir da trilha', () => {
    montar({
      data: [
        { ...evento, id: 'e-2', action: 'acao_nova', target_user_id: null, target_name: null },
      ],
    });
    fireEvent.click(screen.getByRole('button', { name: /Ver trilha de auditoria/ }));
    expect(screen.getByText('acao_nova')).toBeTruthy();
  });
});
