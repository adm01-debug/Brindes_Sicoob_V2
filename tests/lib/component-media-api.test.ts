/**
 * api.ts de mídia do componente de kit: usa a tabela local `component_media` e o bucket
 * privado `component-media`, nunca o external-db-bridge (que devolvia "Tabela não mapeada"
 * para `kit_component_media`).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const state = {
    selectResult: { data: [] as unknown[], error: null as { message: string } | null },
    insertError: null as { message: string } | null,
    deleteError: null as { message: string } | null,
    uploadError: null as { message: string } | null,
    removeError: null as { message: string } | null,
    rpcError: null as { message: string } | null,
  };
  const calls = {
    from: vi.fn(),
    eq: vi.fn(),
    order: vi.fn(),
    insert: vi.fn(),
    deleteEq: vi.fn(),
    upload: vi.fn(),
    remove: vi.fn(),
    storageFrom: vi.fn(),
    rpc: vi.fn(),
    invoke: vi.fn(),
  };
  return { state, calls };
});

vi.mock('@/integrations/supabase/client', () => {
  const selectChain: Record<string, unknown> = {};
  selectChain.eq = (...args: unknown[]) => { h.calls.eq(...args); return selectChain; };
  selectChain.order = (...args: unknown[]) => { h.calls.order(...args); return selectChain; };
  selectChain.limit = () => Promise.resolve(h.state.selectResult);
  return {
    supabase: {
      from: (table: string) => {
        h.calls.from(table);
        return {
          select: () => selectChain,
          insert: (row: unknown) => { h.calls.insert(row); return Promise.resolve({ error: h.state.insertError }); },
          delete: () => ({ eq: (...args: unknown[]) => { h.calls.deleteEq(...args); return Promise.resolve({ error: h.state.deleteError }); } }),
        };
      },
      storage: {
        from: (bucket: string) => {
          h.calls.storageFrom(bucket);
          return {
            upload: (path: string, file: File, options: unknown) => {
              h.calls.upload(path, file, options);
              return Promise.resolve(h.state.uploadError
                ? { data: null, error: h.state.uploadError }
                : { data: { path }, error: null });
            },
            remove: (paths: string[]) => { h.calls.remove(paths); return Promise.resolve({ error: h.state.removeError }); },
          };
        },
      },
      rpc: (...args: unknown[]) => { h.calls.rpc(...args); return Promise.resolve({ error: h.state.rpcError }); },
      functions: { invoke: (...args: unknown[]) => { h.calls.invoke(...args); return Promise.resolve({ data: null, error: null }); } },
    },
    supabaseUrl: 'https://cfmzkthhgliqelozlmwu.supabase.co',
  };
});

import {
  deleteComponentMedia,
  fetchComponentMedia,
  setComponentMediaCover,
  uploadComponentMedia,
  validateComponentMediaFile,
} from '@/components/admin/products/kit-components/api';

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function pngFile(name = 'caneca.png', size = PNG_BYTES.length) {
  const bytes = new Uint8Array(size);
  bytes.set(PNG_BYTES);
  const file = new File([bytes], name, { type: 'image/png' });
  // jsdom não implementa Blob.arrayBuffer em slice(): sem isto a assinatura nem seria lida.
  Object.defineProperty(file, 'slice', { value: () => ({ arrayBuffer: async () => PNG_BYTES.slice(0, 4).buffer }) });
  return file;
}

beforeEach(() => {
  vi.clearAllMocks();
  h.state.selectResult = { data: [], error: null };
  h.state.insertError = null;
  h.state.deleteError = null;
  h.state.uploadError = null;
  h.state.removeError = null;
  h.state.rpcError = null;
});

describe('fetchComponentMedia', () => {
  it('lê de component_media filtrando por component_id e ordenando por sort_order, sem external-db-bridge', async () => {
    h.state.selectResult = { data: [{ id: 'm1', component_id: 'c1' }], error: null };
    const rows = await fetchComponentMedia('c1');
    expect(rows).toEqual([{ id: 'm1', component_id: 'c1' }]);
    expect(h.calls.from).toHaveBeenCalledWith('component_media');
    expect(h.calls.eq).toHaveBeenCalledWith('component_id', 'c1');
    expect(h.calls.order).toHaveBeenCalledWith('sort_order', { ascending: true });
    expect(h.calls.invoke).not.toHaveBeenCalled();
  });

  it('propaga o erro do banco', async () => {
    h.state.selectResult = { data: [], error: { message: 'permission denied' } };
    await expect(fetchComponentMedia('c1')).rejects.toThrow('permission denied');
  });
});

describe('validateComponentMediaFile', () => {
  it('aceita imagem válida de até 5 MB', async () => {
    await expect(validateComponentMediaFile(pngFile())).resolves.toBeNull();
  });

  it('recusa tipo inválido', async () => {
    const pdf = new File(['%PDF'], 'ficha.pdf', { type: 'application/pdf' });
    await expect(validateComponentMediaFile(pdf)).resolves.toMatch(/Extensão|Tipo/);
  });

  it('recusa arquivo acima de 5 MB (limite do bucket)', async () => {
    const big = pngFile('grande.png', 5 * 1024 * 1024 + 1);
    await expect(validateComponentMediaFile(big)).resolves.toMatch(/5MB/);
  });

  it('recusa conteúdo que não bate com a extensão', async () => {
    const fake = new File([new Uint8Array([1, 2, 3, 4, 5, 6])], 'falso.png', { type: 'image/png' });
    // jsdom não implementa Blob.arrayBuffer em slice(): devolve os 4 primeiros bytes à mão.
    Object.defineProperty(fake, 'slice', { value: () => ({ arrayBuffer: async () => new Uint8Array([1, 2, 3, 4]).buffer }) });
    await expect(validateComponentMediaFile(fake)).resolves.toMatch(/não corresponde/);
  });
});

describe('uploadComponentMedia', () => {
  it('envia ao bucket privado e grava a linha com a referência privada, não URL pública', async () => {
    await uploadComponentMedia({ componentId: 'c1', productId: 'p1', file: pngFile(), sortOrder: 2 });
    expect(h.calls.storageFrom).toHaveBeenCalledWith('component-media');
    const [path] = h.calls.upload.mock.calls[0];
    expect(path).toMatch(/^p1\/c1\/[0-9a-f-]{36}\.png$/);
    expect(h.calls.from).toHaveBeenCalledWith('component_media');
    expect(h.calls.insert).toHaveBeenCalledWith(expect.objectContaining({
      component_id: 'c1',
      product_id: 'p1',
      media_type: 'image',
      url: `supabase-storage://component-media/${path}`,
      title: 'caneca.png',
      sort_order: 2,
      is_cover: false,
    }));
  });

  it('não toca no storage nem no banco quando a validação falha', async () => {
    const pdf = new File(['%PDF'], 'ficha.pdf', { type: 'application/pdf' });
    await expect(uploadComponentMedia({ componentId: 'c1', productId: 'p1', file: pdf, sortOrder: 0 }))
      .rejects.toThrow(/ficha\.pdf/);
    expect(h.calls.upload).not.toHaveBeenCalled();
    expect(h.calls.insert).not.toHaveBeenCalled();
  });

  it('remove o objeto do bucket se a linha não puder ser gravada', async () => {
    h.state.insertError = { message: 'new row violates row-level security policy' };
    await expect(uploadComponentMedia({ componentId: 'c1', productId: 'p1', file: pngFile(), sortOrder: 0 }))
      .rejects.toThrow(/Erro ao registrar/);
    const [path] = h.calls.upload.mock.calls[0];
    expect(h.calls.remove).toHaveBeenCalledWith([path]);
  });

  it('não grava linha se o upload falhar', async () => {
    h.state.uploadError = { message: 'Payload too large' };
    await expect(uploadComponentMedia({ componentId: 'c1', productId: 'p1', file: pngFile(), sortOrder: 0 }))
      .rejects.toThrow(/Erro no upload/);
    expect(h.calls.insert).not.toHaveBeenCalled();
  });
});

describe('setComponentMediaCover', () => {
  it('troca a capa pela RPC atômica', async () => {
    await setComponentMediaCover('c1', 'm1');
    expect(h.calls.rpc).toHaveBeenCalledWith('set_component_media_cover', { p_component_id: 'c1', p_media_id: 'm1' });
  });

  it('propaga o erro da RPC', async () => {
    h.state.rpcError = { message: 'midia de imagem nao encontrada neste componente' };
    await expect(setComponentMediaCover('c1', 'm1')).rejects.toThrow(/nao encontrada/);
  });
});

describe('deleteComponentMedia', () => {
  it('apaga a linha e depois o objeto do bucket', async () => {
    await deleteComponentMedia({ id: 'm1', url: 'supabase-storage://component-media/p1/c1/a.png' });
    expect(h.calls.deleteEq).toHaveBeenCalledWith('id', 'm1');
    expect(h.calls.remove).toHaveBeenCalledWith(['p1/c1/a.png']);
  });

  it('não mexe no storage se a linha não pôde ser apagada', async () => {
    h.state.deleteError = { message: 'denied' };
    await expect(deleteComponentMedia({ id: 'm1', url: 'supabase-storage://component-media/p1/c1/a.png' }))
      .rejects.toThrow('denied');
    expect(h.calls.remove).not.toHaveBeenCalled();
  });

  it('avisa quando a linha saiu mas o arquivo ficou no bucket', async () => {
    h.state.removeError = { message: 'boom' };
    await expect(deleteComponentMedia({ id: 'm1', url: 'supabase-storage://component-media/p1/c1/a.png' }))
      .rejects.toThrow(/não saiu do armazenamento/);
  });
});
