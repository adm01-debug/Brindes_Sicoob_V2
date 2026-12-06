/**
 * A aba Blog do CMS precisa distinguir "nenhum post cadastrado" de "a leitura
 * falhou", e o formulário precisa montar o payload exato que o banco espera
 * (slug derivado do título, campos vazios como null).
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  useBlogPosts: vi.fn(),
  refetch: vi.fn(),
  salvar: vi.fn(),
  excluir: vi.fn(),
  askConfirm: vi.fn(),
  logAdminAction: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn(), auth: { getUser: vi.fn() } },
}));
vi.mock('@/hooks/useBlogPosts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useBlogPosts')>();
  return { ...actual, useBlogPosts: mocks.useBlogPosts };
});
vi.mock('@/stores/useConfirmDialogStore', () => ({ askConfirm: mocks.askConfirm }));
vi.mock('@/utils/adminAudit', () => ({ logAdminAction: mocks.logAdminAction }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { BlogPostsTab } from '@/components/admin/cms/BlogPostsTab';

const POST = {
  id: 'post-1',
  title: 'Assembleia de 2026',
  slug: 'assembleia-de-2026',
  content: 'Conteúdo completo',
  excerpt: 'Resumo curto',
  author_id: null,
  featured_image_url: null,
  category: 'Notícias',
  is_published: true,
  published_at: '2026-03-10T12:00:00.000Z',
  created_at: '2026-03-01T12:00:00.000Z',
  updated_at: '2026-03-01T12:00:00.000Z',
};

function estado(parcial: Record<string, unknown>) {
  mocks.useBlogPosts.mockReturnValue({
    posts: [],
    isLoading: false,
    error: null,
    refetch: mocks.refetch,
    savePost: { mutateAsync: mocks.salvar, isPending: false },
    deletePost: { mutateAsync: mocks.excluir, isPending: false },
    ...parcial,
  });
}

describe('BlogPostsTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('mostra a falha de leitura como alerta, não como lista vazia', () => {
    estado({ posts: undefined, error: new Error('permission denied for table blog_posts') });

    render(<BlogPostsTab />);

    const alerta = screen.getByRole('alert');
    expect(alerta.textContent).toContain('permission denied for table blog_posts');
    expect(alerta.textContent).toContain('Isto não é uma lista vazia');
    expect(screen.queryByText(/Nenhum post criado/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it('diz que nada foi cadastrado quando a consulta volta vazia', () => {
    estado({ posts: [] });

    render(<BlogPostsTab />);

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText(/Nenhum post criado/)).toBeTruthy();
  });

  it('lista título, categoria e situação do post', () => {
    estado({ posts: [POST] });

    render(<BlogPostsTab />);

    expect(screen.getByText('Assembleia de 2026')).toBeTruthy();
    expect(screen.getByText('Notícias')).toBeTruthy();
    expect(screen.getByText('Publicado')).toBeTruthy();
  });

  it('salva um post novo com slug derivado do título e campos vazios como null', async () => {
    estado({ posts: [] });
    mocks.salvar.mockResolvedValue(undefined);

    render(<BlogPostsTab />);
    fireEvent.click(screen.getByRole('button', { name: /Novo post/ }));

    fireEvent.change(screen.getByLabelText('Título'), {
      target: { value: 'Prêmio de Cooperativismo 2026' },
    });
    fireEvent.change(screen.getByLabelText('Conteúdo'), { target: { value: 'Texto do post' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar post' }));

    await waitFor(() => expect(mocks.salvar).toHaveBeenCalledTimes(1));
    expect(mocks.salvar).toHaveBeenCalledWith({
      id: undefined,
      title: 'Prêmio de Cooperativismo 2026',
      slug: 'premio-de-cooperativismo-2026',
      excerpt: null,
      content: 'Texto do post',
      category: null,
      featured_image_url: null,
      is_published: false,
      published_at: null,
    });
    expect(mocks.logAdminAction).toHaveBeenCalledWith(
      expect.objectContaining({ event_type: 'CREATE', entity_type: 'blog_posts' }),
    );
  });

  it('abre o formulário já preenchido ao editar', () => {
    estado({ posts: [POST] });

    render(<BlogPostsTab />);
    fireEvent.click(screen.getByRole('button', { name: 'Editar Assembleia de 2026' }));

    expect((screen.getByLabelText('Título') as HTMLInputElement).value).toBe('Assembleia de 2026');
    expect((screen.getByLabelText('Endereço (slug)') as HTMLInputElement).value).toBe(
      'assembleia-de-2026',
    );
  });

  it('não exclui nada quando a confirmação é recusada', async () => {
    estado({ posts: [POST] });
    mocks.askConfirm.mockResolvedValue(false);

    render(<BlogPostsTab />);
    fireEvent.click(screen.getByRole('button', { name: 'Excluir Assembleia de 2026' }));

    await waitFor(() => expect(mocks.askConfirm).toHaveBeenCalledTimes(1));
    expect(mocks.excluir).not.toHaveBeenCalled();
  });
});

describe('mensagemDeFalhaNoPost', () => {
  it('traduz 42501 e 23505 em frases, sem vazar SQL', async () => {
    const { mensagemDeFalhaNoPost, gerarSlug } =
      await vi.importActual<typeof import('@/hooks/useBlogPosts')>('@/hooks/useBlogPosts');

    expect(mensagemDeFalhaNoPost({ code: '42501' })).toContain('não tem permissão');
    expect(mensagemDeFalhaNoPost({ code: '23505' })).toContain('slug');
    expect(mensagemDeFalhaNoPost(new Error('falha de rede'))).toBe('falha de rede');
    expect(gerarSlug('Ação & Cooperação 2026!')).toBe('acao-cooperacao-2026');
  });
});
