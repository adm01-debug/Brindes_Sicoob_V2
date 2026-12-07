import { describe, expect, it } from 'vitest';
import { toTemplateAreas, fromTemplateAreas } from '@/components/mockup/MockupTemplateMenu';
import type { PersonalizationArea } from '@/components/mockup/MultiAreaManager';

function area(overrides: Partial<PersonalizationArea> = {}): PersonalizationArea {
  return {
    id: 'area-1',
    name: 'Peito',
    positionX: 40,
    positionY: 30,
    logoWidth: 8,
    logoHeight: 4,
    logoRotation: 10,
    logoScale: 1.2,
    logoPreview: 'blob:abc',
    maxWidthCm: 10,
    ...overrides,
  };
}

describe('template de mockup — conversão de áreas', () => {
  it('leva posição, tamanho, rotação e escala para o template', () => {
    expect(toTemplateAreas([area()])).toEqual([
      { name: 'Peito', positionX: 40, positionY: 30, logoWidth: 8, logoHeight: 4, logoRotation: 10, logoScale: 1.2 },
    ]);
  });

  it('remove metadados do produto e a prévia do logo ao salvar', () => {
    const [serialized] = toTemplateAreas([area()]);
    expect(serialized).not.toHaveProperty('logoPreview');
    expect(serialized).not.toHaveProperty('maxWidthCm');
  });

  it('volta do template com ids novos e sem logo aplicado', () => {
    const restored = fromTemplateAreas([
      { name: 'Peito', positionX: 40, positionY: 30, logoWidth: 8, logoHeight: 4, logoRotation: 10 },
    ]);
    expect(restored).toHaveLength(1);
    expect(restored[0]).toMatchObject({ name: 'Peito', positionX: 40, positionY: 30, logoWidth: 8, logoHeight: 4 });
    expect(restored[0].logoPreview).toBeNull();
  });

  it('não repete o id quando o template tem várias áreas', () => {
    const restored = fromTemplateAreas([
      { name: 'Frente', positionX: 50, positionY: 50, logoWidth: 5, logoHeight: 3 },
      { name: 'Costas', positionX: 20, positionY: 20, logoWidth: 4, logoHeight: 2 },
    ]);
    expect(new Set(restored.map((item) => item.id)).size).toBe(2);
  });

  it('sobrevive a ida e volta sem perder medidas', () => {
    const original = area();
    const [restored] = fromTemplateAreas(toTemplateAreas([original]));
    expect(restored).toMatchObject({
      positionX: original.positionX, positionY: original.positionY,
      logoWidth: original.logoWidth, logoHeight: original.logoHeight,
      logoRotation: original.logoRotation, logoScale: original.logoScale,
    });
  });
});