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
});
