/** EDG-34: o que a policy recusa no upload direto é convertido (logo) ou barrado com motivo (piloto). */
import { afterEach, describe, expect, it, vi } from 'vitest';

const upload = vi.hoisted(() => vi.fn(async () => ({ error: null })));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { storage: { from: () => ({ upload }) } },
}));

import { uploadLogoToStorage } from '@/lib/mockup-storage';
import { OrderService } from '@/services/OrderService';

afterEach(() => {
  upload.mockClear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('upload direto no storage', () => {
  it('converte logo SVG para PNG antes de enviar', async () => {
    vi.stubGlobal(
      'Image',
      class {
        naturalWidth = 10;
        naturalHeight = 10;
        onload: () => void = () => {};
        set src(_value: string) {
          queueMicrotask(() => this.onload());
        }
      },
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
      'data:image/png;base64,iVBORw0KGgo=',
    );

    const reference = await uploadLogoToStorage('u1', 'data:image/svg+xml;base64,PHN2Zy8+', 'logo');

    expect(reference).toMatch(/\.png$/);
    expect(upload).toHaveBeenCalledWith(
      expect.stringMatching(/^u1\/logos\/.+\.png$/),
      expect.anything(),
      expect.objectContaining({ contentType: 'image/png' }),
    );
  });

  it('recusa foto piloto em formato fora da lista, sem chamar o storage', async () => {
    const file = new File(['x'], 'piloto.tiff', { type: 'image/tiff' });

    await expect(OrderService.uploadPilotPhoto('o1', file)).rejects.toThrow('Formato não aceito');
    expect(upload).not.toHaveBeenCalled();
  });
});
