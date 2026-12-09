import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  fetchComponentMedia: vi.fn(),
  uploadComponentMedia: vi.fn(),
  setComponentMediaCover: vi.fn(),
  deleteComponentMedia: vi.fn(),
}));

vi.mock('@/components/admin/products/kit-components/api', () => ({
  COMPONENT_MEDIA_BUCKET: 'component-media',
  COMPONENT_MEDIA_MAX_MB: 5,
  COMPONENT_MEDIA_EXTENSIONS: ['.jpg', '.jpeg', '.png', '.webp', '.mp4', '.webm'],
  ...api,
}));
vi.mock('@/components/common/PrivateStorageImage', () => ({
  PrivateStorageImage: ({ value, alt }: { value: string; alt?: string }) => <img src={value} alt={alt} />,
}));
vi.mock('@/lib/private-storage', () => ({ resolvePrivateStorageUrl: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { ComponentMediaManager } from '@/components/admin/products/kit-components/ComponentMediaManager';

const IMG = { id: 'm1', component_id: 'c1', product_id: 'p1', media_type: 'image', url: 'supabase-storage://component-media/p1/c1/a.png', title: 'a.png', sort_order: 0, is_cover: true };
const IMG2 = { ...IMG, id: 'm2', title: 'b.png', sort_order: 1, is_cover: false };
const VIDEO = { ...IMG, id: 'm3', media_type: 'video', title: 'v.mp4', url: 'supabase-storage://component-media/p1/c1/v.mp4', sort_order: 2, is_cover: false };

function renderManager() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ComponentMediaManager componentId="c1" productId="p1" componentName="Caneca" />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: /Mídia/ }));
}

beforeEach(() => {
  vi.clearAllMocks();
  api.fetchComponentMedia.mockResolvedValue([]);
  api.uploadComponentMedia.mockResolvedValue(undefined);
  api.setComponentMediaCover.mockResolvedValue(undefined);
  api.deleteComponentMedia.mockResolvedValue(undefined);
});

describe('ComponentMediaManager', () => {
  it('mostra o estado vazio', async () => {
    renderManager();
    expect(await screen.findByText('Nenhuma mídia adicionada a este componente')).toBeTruthy();
  });

  it('mostra o estado de erro e tenta de novo', async () => {
    api.fetchComponentMedia.mockRejectedValueOnce(new Error('permission denied'));
    renderManager();
    expect((await screen.findByRole('alert')).textContent).toContain('permission denied');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    await waitFor(() => expect(api.fetchComponentMedia).toHaveBeenCalledTimes(2));
  });

  it('lista imagens e vídeos com a capa marcada', async () => {
    api.fetchComponentMedia.mockResolvedValue([IMG, VIDEO]);
    renderManager();
    expect(await screen.findByAltText('a.png')).toBeTruthy();
    expect(screen.getByText('Capa')).toBeTruthy();
    expect(screen.getAllByText('Vídeo').length).toBeGreaterThan(0);
  });

  it('envia os arquivos escolhidos, em sequência, com a próxima ordem', async () => {
    api.fetchComponentMedia.mockResolvedValue([IMG]);
    renderManager();
    await screen.findByAltText('a.png');
    const input = screen.getByLabelText('Selecionar arquivos de mídia') as HTMLInputElement;
    const f1 = new File(['x'], 'um.png', { type: 'image/png' });
    const f2 = new File(['y'], 'dois.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [f1, f2] } });
    await waitFor(() => expect(api.uploadComponentMedia).toHaveBeenCalledTimes(2));
    expect(api.uploadComponentMedia).toHaveBeenNthCalledWith(1, { componentId: 'c1', productId: 'p1', file: f1, sortOrder: 1 });
    expect(api.uploadComponentMedia).toHaveBeenNthCalledWith(2, { componentId: 'c1', productId: 'p1', file: f2, sortOrder: 2 });
  });

  it('mostra o erro por arquivo sem derrubar os demais', async () => {
    api.uploadComponentMedia
      .mockRejectedValueOnce(new Error('ruim.pdf: Extensão de arquivo não permitida.'))
      .mockResolvedValueOnce(undefined);
    renderManager();
    await screen.findByText('Nenhuma mídia adicionada a este componente');
    const input = screen.getByLabelText('Selecionar arquivos de mídia') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(['x'], 'ruim.pdf'), new File(['y'], 'bom.png', { type: 'image/png' })] } });
    expect(await screen.findByText('ruim.pdf: Extensão de arquivo não permitida.')).toBeTruthy();
    expect(api.uploadComponentMedia).toHaveBeenCalledTimes(2);
  });

  it('define a capa pela RPC atômica', async () => {
    api.fetchComponentMedia.mockResolvedValue([IMG, IMG2]);
    renderManager();
    await screen.findByAltText('b.png');
    fireEvent.click(screen.getByRole('button', { name: 'Definir como capa' }));
    await waitFor(() => expect(api.setComponentMediaCover).toHaveBeenCalledWith('c1', 'm2'));
  });

  it('só exclui depois da confirmação', async () => {
    api.fetchComponentMedia.mockResolvedValue([IMG2]);
    renderManager();
    await screen.findByAltText('b.png');
    fireEvent.click(screen.getByRole('button', { name: 'Excluir mídia' }));
    expect(api.deleteComponentMedia).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(api.deleteComponentMedia).toHaveBeenCalledWith(IMG2));
  });
});
