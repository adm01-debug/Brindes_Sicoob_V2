/**
 * O painel de retorno do cliente no Magic Up precisa separar três situações
 * que se parecem em tela: ainda não há geração, a geração não tem comentário,
 * e a leitura do banco falhou.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  useMagicUpFeedback: vi.fn(),
  refetch: vi.fn(),
  comentar: vi.fn(),
  excluir: vi.fn(),
  reagir: vi.fn(),
  publicar: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn(), auth: { getUser: vi.fn() } },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u-1' } }) }));
vi.mock('@/hooks/useMagicUpFeedback', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useMagicUpFeedback')>();
  return { ...actual, useMagicUpFeedback: mocks.useMagicUpFeedback };
});
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { MagicUpFeedbackPanel } from '@/components/magic-up/MagicUpFeedbackPanel';

const COMENTARIO = {
  id: 'c-1',
  authorName: 'Cooperativa Centro',
  comment: 'Aumentar o logo no canto direito',
  createdAt: '2026-12-01T12:00:00.000Z',
  isPublic: false,
};

function estado(parcial: Record<string, unknown>) {
  mocks.useMagicUpFeedback.mockReturnValue({
    feedback: { comments: [], reactions: [] },
    isLoading: false,
    error: null,
    refetch: mocks.refetch,
    addComment: { mutateAsync: mocks.comentar, isPending: false },
    deleteComment: { mutate: mocks.excluir },
    setCommentVisibility: { mutate: mocks.publicar },
    toggleReaction: { mutate: mocks.reagir, isPending: false },
    ...parcial,
  });
}

describe('MagicUpFeedbackPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('pede uma geração antes de aceitar comentário', () => {
    estado({ feedback: undefined });

    render(<MagicUpFeedbackPanel generationId={null} />);

    expect(screen.getByText(/Gere uma imagem para registrar/)).toBeTruthy();
    expect(screen.queryByLabelText('Comentário')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('mostra a falha de leitura como alerta, não como "sem comentário"', () => {
    estado({
      feedback: undefined,
      error: new Error('permission denied for table magic_up_comments'),
    });

    render(<MagicUpFeedbackPanel generationId="g-1" />);

    const alerta = screen.getByRole('alert');
    expect(alerta.textContent).toContain('permission denied for table magic_up_comments');
    expect(alerta.textContent).toContain('Isto não é uma lista vazia');
    expect(screen.queryByText(/Nenhum comentário registrado/)).toBeNull();
    expect(screen.queryByLabelText('Comentário')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it('diz que não há comentário quando a consulta volta vazia', () => {
    estado({});

    render(<MagicUpFeedbackPanel generationId="g-1" />);

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText(/Nenhum comentário registrado/)).toBeTruthy();
  });

  it('registra o comentário com autor e texto limpos', async () => {
    estado({});
    mocks.comentar.mockResolvedValue(undefined);

    render(<MagicUpFeedbackPanel generationId="g-1" authorPadrao="Cooperativa Centro" />);

    expect((screen.getByLabelText('Quem comentou') as HTMLInputElement).value).toBe(
      'Cooperativa Centro',
    );
    fireEvent.change(screen.getByLabelText('Comentário'), {
      target: { value: '  logo maior  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar comentário' }));

    await waitFor(() => expect(mocks.comentar).toHaveBeenCalledTimes(1));
    expect(mocks.comentar).toHaveBeenCalledWith({
      authorName: 'Cooperativa Centro',
      comment: 'logo maior',
    });
  });

  it('alterna a reação pelo id que já está em tela, sem upsert', () => {
    estado({
      feedback: { comments: [], reactions: [{ id: 'r-1', reactionType: 'aprovado' }] },
    });

    render(<MagicUpFeedbackPanel generationId="g-1" />);

    const aprovado = screen.getByRole('button', { name: 'Aprovado' });
    expect(aprovado.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(aprovado);
    expect(mocks.reagir).toHaveBeenCalledWith({ reactionType: 'aprovado', existingId: 'r-1' });

    const amei = screen.getByRole('button', { name: 'Amei' });
    expect(amei.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(amei);
    expect(mocks.reagir).toHaveBeenCalledWith({ reactionType: 'amei', existingId: null });
  });

  it('lista o comentário com autor e oferece exclusão nomeada', () => {
    estado({ feedback: { comments: [COMENTARIO], reactions: [] } });

    render(<MagicUpFeedbackPanel generationId="g-1" />);

    expect(screen.getByText('Aumentar o logo no canto direito')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: 'Excluir comentário de Cooperativa Centro' }),
    );
    expect(mocks.excluir).toHaveBeenCalledWith('c-1');
  });

  it('publica o comentário interno no link e mostra o selo', () => {
    estado({ feedback: { comments: [COMENTARIO], reactions: [] } });

    render(<MagicUpFeedbackPanel generationId="g-1" />);

    expect(screen.queryByText('No link público')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Publicar comentário de Cooperativa Centro no link público',
      }),
    );
    expect(mocks.publicar).toHaveBeenCalledWith({ id: 'c-1', isPublic: true });
  });

  it('volta a esconder o comentário que já estava no link', () => {
    estado({
      feedback: { comments: [{ ...COMENTARIO, isPublic: true }], reactions: [] },
    });

    render(<MagicUpFeedbackPanel generationId="g-1" />);

    expect(screen.getByText('No link público')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Ocultar comentário de Cooperativa Centro do link público',
      }),
    );
    expect(mocks.publicar).toHaveBeenCalledWith({ id: 'c-1', isPublic: false });
  });
});

describe('mensagemDeFalhaNoFeedback', () => {
  it('traduz 42501 e 23503 em frase, sem vazar SQL', async () => {
    const { mensagemDeFalhaNoFeedback } = await vi.importActual<
      typeof import('@/hooks/useMagicUpFeedback')
    >('@/hooks/useMagicUpFeedback');

    expect(mensagemDeFalhaNoFeedback({ code: '42501' })).toContain('Só quem gerou esta imagem');
    expect(mensagemDeFalhaNoFeedback({ code: '23503' })).toContain('não existe mais');
    expect(mensagemDeFalhaNoFeedback(new Error('falha de rede'))).toBe('falha de rede');
  });
});
