import { describe, expect, it } from 'vitest';
import {
  compareArtworkVersions,
  describeArtworkSpecification,
  readArtworkSpecification,
} from '@/lib/sicoob/artworkComparison';

describe('readArtworkSpecification', () => {
  it('le os tres formatos historicos do snapshot', () => {
    const unico = readArtworkSpecification({ techniqueId: 'hot-stamping', colors: 2, width: 5, height: 3 });
    const lista = readArtworkSpecification([{ techniqueId: 'hot-stamping', colors_count: 2, largura_cm: 5, altura_cm: 3 }]);
    const envelope = readArtworkSpecification({
      personalizations: [{ technique_id: 'hot-stamping', num_cores: 2, width_cm: 5, height_cm: 3 }],
    });
    expect(unico).toEqual(lista);
    expect(unico).toEqual(envelope);
    expect(unico[0]).toEqual({ techniqueId: 'hot-stamping', colors: 2, widthCm: 5, heightCm: 3 });
  });

  it('trata snapshot vazio ou sem tecnica como sem personalizacao', () => {
    expect(readArtworkSpecification(null)).toEqual([]);
    expect(readArtworkSpecification({})).toEqual([]);
    expect(readArtworkSpecification([{ colors: 2 }])).toEqual([]);
  });

  it('descreve a especificacao em linguagem de negocio', () => {
    expect(describeArtworkSpecification({ techniqueId: 'hot-stamping', colors: 2, widthCm: 5, heightCm: 3 }))
      .toBe('hot-stamping · 2 cores · 5×3 cm');
    expect(describeArtworkSpecification({ techniqueId: 'laser', colors: null, widthCm: null, heightCm: null }))
      .toBe('laser');
  });
});

describe('compareArtworkVersions', () => {
  it('detecta troca de arquivo e de area congelada', () => {
    const result = compareArtworkVersions(
      { fileSha256: 'a'.repeat(64), snapshot: { personalizations: [{ techniqueId: 'hot-stamping', colors: 2, width: 5, height: 3 }] } },
      { fileSha256: 'b'.repeat(64), snapshot: { personalizations: [{ techniqueId: 'hot-stamping', colors: 3, width: 6, height: 3 }] } },
    );
    expect(result.fileChanged).toBe(true);
    expect(result.specificationChanged).toBe(true);
    expect(result.changes).toEqual([
      'hot-stamping: cores 2 → 3',
      'hot-stamping: área 5×3 cm → 6×3 cm',
    ]);
  });

  it('sem mudanca de especificacao quando so o arquivo muda', () => {
    const spec = { personalizations: [{ techniqueId: 'laser', colors: 1, width: 4, height: 4 }] };
    const result = compareArtworkVersions(
      { fileSha256: 'a'.repeat(64), snapshot: spec },
      { fileSha256: 'c'.repeat(64), snapshot: spec },
    );
    expect(result.fileChanged).toBe(true);
    expect(result.specificationChanged).toBe(false);
    expect(result.changes).toEqual([]);
  });

  it('marca tecnica removida e adicionada', () => {
    const result = compareArtworkVersions(
      { snapshot: [{ techniqueId: 'bordado', colors: 1 }] },
      { snapshot: [{ techniqueId: 'uv-digital', colors: 4 }] },
    );
    expect(result.changes).toEqual(['bordado: removida', 'uv-digital: adicionada']);
  });
});