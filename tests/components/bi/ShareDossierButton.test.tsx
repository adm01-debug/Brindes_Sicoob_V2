/**
 * O link publico do dossie nunca era gerado: a edge function `bi-share-dossier`
 * aceita POST, mas nenhuma tela chamava. Estes testes travam o ciclo completo:
 * POST autenticado -> token -> URL publica /dossie/:token copiada.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { getSession: mocks.getSession } },
  getSupabaseFunctionUrl: (name: string) => `https://projeto.supabase.co/functions/v1/${name}`,
}));

import { ShareDossierButton } from '@/components/bi/ShareDossierButton';

const PROPS = { clientId: 'c-1', clientName: 'Coop Teste', ramoAtividade: 'Brindes' };

function sessaoAutenticada() {
  mocks.getSession.mockResolvedValue({ data: { session: { access_token: 'jwt-abc' } } });
}

describe('ShareDossierButton: gera o link publico do dossie (DOC-11)', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    cleanup();
    mocks.getSession.mockReset();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('faz POST em bi-share-dossier com o cliente e monta /dossie/:token', async () => {
    sessaoAutenticada();
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ token: 'tok 1', expiresAt: '2026-12-13T00:00:00Z' }),
    });

    render(<ShareDossierButton {...PROPS} />);
    await userEvent.click(screen.getByRole('button', { name: /Compartilhar dossie/ }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://projeto.supabase.co/functions/v1/bi-share-dossier');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer jwt-abc');
    const corpo = JSON.parse(init.body);
    expect(corpo).toMatchObject({ clientId: 'c-1', clientName: 'Coop Teste', ramoAtividade: 'Brindes' });
    expect(corpo.expiresInDays).toBe(7);

    await waitFor(() => expect(screen.getByTitle(/\/dossie\/tok%201$/)).toBeTruthy());
  });

  it('sem sessao nao chama a funcao e nao gera link', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null } });
    render(<ShareDossierButton {...PROPS} />);
    await userEvent.click(screen.getByRole('button', { name: /Compartilhar dossie/ }));
    await waitFor(() => expect(mocks.getSession).toHaveBeenCalled());
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByTitle(/\/dossie\//)).toBeNull();
  });

  it('erro da funcao nao deixa link quebrado na tela', async () => {
    sessaoAutenticada();
    fetchMock.mockResolvedValue({ ok: false, status: 500, json: async () => ({ error: 'segredo ausente' }) });
    render(<ShareDossierButton {...PROPS} />);
    await userEvent.click(screen.getByRole('button', { name: /Compartilhar dossie/ }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(screen.queryByTitle(/\/dossie\//)).toBeNull();
  });
});
