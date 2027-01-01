import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke } } }));
vi.mock('@/components/seo/PageSEO', () => ({ PageSEO: () => null }));

import DropboxBrowserPage from '@/pages/DropboxBrowserPage';

const negado = (status: number) => ({ data: null, error: Object.assign(new Error('non-2xx'), { context: { status } }) });

describe('DropboxBrowserPage', () => {
  beforeEach(() => {
    invoke.mockReset();
  });

  it('avisa quem não é da equipe interna, sem pedir configuração', async () => {
    invoke.mockResolvedValue(negado(403));
    render(<DropboxBrowserPage />);
    expect(await screen.findByText('Acesso restrito')).toBeInTheDocument();
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it('sem pasta liberada, diz o que falta', async () => {
    invoke.mockResolvedValue({ data: { connected: false }, error: null });
    render(<DropboxBrowserPage />);
    expect(await screen.findByText('Dropbox não conectado')).toBeInTheDocument();
    expect(screen.getByText(/pasta liberada/)).toBeInTheDocument();
  });

  it('não mostra nem oferece níveis acima da pasta liberada', async () => {
    const pasta = { '.tag': 'folder', id: '1', name: '2026', path_lower: '/artes/sicoob/2026', path_display: '' };
    invoke.mockImplementation(async (_nome: string, { body }: { body: { action: string; path?: string } }) => {
      if (body.action === 'check') return { data: { connected: true }, error: null };
      const dentro = body.path === pasta.path_lower;
      return { data: { entries: dentro ? [] : [pasta], path: dentro ? body.path : '', root: '/Artes/Sicoob' }, error: null };
    });
    render(<DropboxBrowserPage />);
    fireEvent.click(await screen.findByText('2026'));
    expect(await screen.findByText('Pasta vazia')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /artes|sicoob/i })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /voltar/i }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /voltar/i })).toBeNull());
  });

  describe('arquivos', () => {
    const arquivo = (id: string) => ({ '.tag': 'file', id, name: `${id}.pdf`, path_lower: `/artes/${id}.pdf`, path_display: '' });
    const servidor = (link: () => unknown) =>
      invoke.mockImplementation(async (_nome: string, { body }: { body: { action: string; cursor?: string } }) => {
        if (body.action === 'check') return { data: { connected: true }, error: null };
        if (body.action === 'link') return link();
        return body.cursor
          ? { data: { entries: [arquivo('b')], path: '', root: '/Artes', cursor: 'fim', has_more: false }, error: null }
          : { data: { entries: [arquivo('a')], path: '', root: '/Artes', cursor: 'c1', has_more: true }, error: null };
      });

    it('abre o arquivo em nova aba', async () => {
      const aba = { opener: {}, location: { href: '' }, close: vi.fn() };
      vi.spyOn(window, 'open').mockReturnValue(aba as unknown as Window);
      servidor(() => ({ data: { link: 'https://dl.test/a' }, error: null }));
      render(<DropboxBrowserPage />);
      fireEvent.click(await screen.findByRole('button', { name: 'Abrir a.pdf' }));
      await waitFor(() => expect(aba.location.href).toBe('https://dl.test/a'));
      expect(aba.opener).toBeNull();
      expect(invoke).toHaveBeenLastCalledWith('dropbox-list', { body: { path: '/artes/a.pdf', action: 'link' } });
    });

    it('fecha a aba se o link falhar', async () => {
      const aba = { opener: {}, location: { href: '' }, close: vi.fn() };
      vi.spyOn(window, 'open').mockReturnValue(aba as unknown as Window);
      servidor(() => negado(500));
      render(<DropboxBrowserPage />);
      fireEvent.click(await screen.findByRole('button', { name: 'Abrir a.pdf' }));
      await waitFor(() => expect(aba.close).toHaveBeenCalled());
      expect(aba.location.href).toBe('');
    });

    it('carrega o restante de uma pasta grande', async () => {
      servidor(() => null);
      render(<DropboxBrowserPage />);
      fireEvent.click(await screen.findByRole('button', { name: 'Carregar mais' }));
      expect(await screen.findByText('b.pdf')).toBeInTheDocument();
      expect(screen.getByText('a.pdf')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull();
    });
  });
});
