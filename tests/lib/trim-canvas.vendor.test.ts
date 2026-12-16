/**
 * trim-canvas (shim) — o pacote original quebrava a aprovacao publica:
 * o Vite resolvia o build UMD, o import default virava `undefined` e
 * `getTrimmedCanvas()` estourava "(0, import_trim_canvas.default) is not a
 * function". Sem o recorte, nenhuma resposta de aprovacao/recusa era enviada.
 */
import { describe, expect, it, vi } from 'vitest';
import trimCanvas from '@/lib/vendor/trim-canvas';

/** Canvas falso com o pedaco nao transparente em [8..11] x [4..5]. */
function fakeCanvas(width = 20, height = 10) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 4; y <= 5; y++) {
    for (let x = 8; x <= 11; x++) {
      data[(width * y + x) * 4 + 3] = 255;
    }
  }

  const putImageData = vi.fn();
  const context = {
    getImageData: (sx: number, sy: number, sw: number, sh: number) => ({
      data: sx === 0 && sy === 0 ? data : new Uint8ClampedArray(sw * sh * 4),
      width: sw,
      height: sh,
    }),
    clearRect: vi.fn(),
    putImageData,
  };

  const canvas = {
    width,
    height,
    getContext: () => context,
  };

  return { canvas: canvas as unknown as HTMLCanvasElement, putImageData, context };
}

describe('trim-canvas (vendor shim)', () => {
  it('recorta para a area com pixels e devolve o mesmo canvas', () => {
    const { canvas, putImageData } = fakeCanvas();

    const result = trimCanvas(canvas);

    expect(result).toBe(canvas);
    expect(canvas.width).toBe(4);
    expect(canvas.height).toBe(2);
    expect(putImageData).toHaveBeenCalledTimes(1);
    const [, dx, dy] = putImageData.mock.calls[0];
    expect([dx, dy]).toEqual([0, 0]);
  });

  it('nao quebra quando o quadro esta em branco (assinatura vazia)', () => {
    const { canvas, putImageData } = fakeCanvas();
    canvas.getContext = (() => ({
      getImageData: (_x: number, _y: number, w: number, h: number) => ({
        data: new Uint8ClampedArray(w * h * 4),
        width: w,
        height: h,
      }),
      clearRect: vi.fn(),
      putImageData: vi.fn(),
    })) as never;

    expect(() => trimCanvas(canvas)).not.toThrow();
    expect(canvas.width).toBe(20);
    expect(putImageData).not.toHaveBeenCalled();
  });

  it('sem contexto 2d devolve o canvas sem alterar dimensoes', () => {
    const canvas = { width: 30, height: 15, getContext: () => null } as unknown as HTMLCanvasElement;
    expect(trimCanvas(canvas)).toBe(canvas);
    expect(canvas.width).toBe(30);
  });
});