/**
 * O menu de templates de mockup precisa aplicar a geometria salva sem mexer
 * nas áreas oficiais do produto (nome, logo e limites), e precisa distinguir
 * "não tenho templates" de "a leitura dos templates falhou".
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PersonalizationArea } from '@/components/mockup/MultiAreaManager';

const mocks = vi.hoisted(() => ({
  useMockupTemplates: vi.fn(),
  refetch: vi.fn(),
  salvar: vi.fn(),
  excluir: vi.fn(),
  somarUso: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn(), auth: { getUser: vi.fn() } },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u-1' } }) }));
vi.mock('@/hooks/useMockupTemplates', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useMockupTemplates')>();
  return { ...actual, useMockupTemplates: mocks.useMockupTemplates };
});
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import {
  MockupTemplatesMenu,
  TEMPLATES_INTERNOS,
  aplicarTemplateNasAreas,
} from '@/components/mockup/MockupTemplatesMenu';

const AREA: PersonalizationArea = {
  id: 'area-1',
  name: 'Frente oficial',
  positionX: 10,
  positionY: 20,
  logoWidth: 3,
  logoHeight: 2,
  logoRotation: 15,
  logoScale: 80,
  logoPreview: 'data:image/png;base64,abc',
  maxWidthCm: 12,
  techniquesAvailable: 4,
};

function estado(parcial: Record<string, unknown>) {
  mocks.useMockupTemplates.mockReturnValue({
    templates: [],
    isLoading: false,
    error: null,
    refetch: mocks.refetch,
    saveTemplate: { mutateAsync: mocks.salvar, isPending: false },
    deleteTemplate: { mutate: mocks.excluir },
    registerUse: { mutate: mocks.somarUso },
    ...parcial,
  });
}

function naIndice(areas: PersonalizationArea[], indice: number): PersonalizationArea {
  const area = areas[indice];
  if (!area) throw new Error(`esperava uma área no índice ${indice}`);
  return area;
}

describe('aplicarTemplateNasAreas', () => {
  it('troca só a geometria e preserva nome, logo e limites oficiais da área', () => {
    const resultado = naIndice(
      aplicarTemplateNasAreas(
        [AREA],
        [{ name: 'Qualquer', positionX: 50, positionY: 38, logoWidth: 10, logoHeight: 8 }],
      ),
      0,
    );

    expect(resultado.positionX).toBe(50);
    expect(resultado.positionY).toBe(38);
    expect(resultado.logoWidth).toBe(10);
    expect(resultado.logoHeight).toBe(8);
    expect(resultado.name).toBe('Frente oficial');
    expect(resultado.logoPreview).toBe('data:image/png;base64,abc');
    expect(resultado.maxWidthCm).toBe(12);
    expect(resultado.techniquesAvailable).toBe(4);
  });

  it('mantém rotação e escala da área quando o template não traz esses valores', () => {
    const resultado = naIndice(
      aplicarTemplateNasAreas(
        [AREA],
        [{ name: 'Frente', positionX: 50, positionY: 50, logoWidth: 5, logoHeight: 5 }],
      ),
      0,
    );

    expect(resultado.logoRotation).toBe(15);
    expect(resultado.logoScale).toBe(80);
  });

  it('não cria nem apaga área quando o template tem quantidade diferente', () => {
    const segunda = { ...AREA, id: 'area-2', name: 'Costas oficial' };
    const resultado = aplicarTemplateNasAreas(
      [AREA, segunda],
      [{ name: 'Frente', positionX: 1, positionY: 2, logoWidth: 3, logoHeight: 4 }],
    );

    expect(resultado).toHaveLength(2);
    expect(naIndice(resultado, 0).positionX).toBe(1);
    expect(naIndice(resultado, 1)).toEqual(segunda);
  });
});

describe('MockupTemplatesMenu', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('mostra a falha de leitura como alerta, não como "sem templates"', () => {
    estado({
      templates: undefined,
      error: new Error('permission denied for table mockup_templates'),
    });

    render(<MockupTemplatesMenu areas={[AREA]} onAreasChange={vi.fn()} />);

    const alerta = screen.getByRole('alert');
    expect(alerta.textContent).toContain('permission denied for table mockup_templates');
    expect(alerta.textContent).toContain('não significa que você não tem templates salvos');
    expect(screen.queryByRole('button', { name: /Templates/ })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it('abre o menu de templates quando a leitura funciona', () => {
    estado({ templates: [] });

    render(<MockupTemplatesMenu areas={[AREA]} onAreasChange={vi.fn()} />);

    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('button', { name: /Templates/ })).toBeTruthy();
  });

  it('aplica um template salvo e registra o uso', () => {
    const onAreasChange = vi.fn();
    estado({
      templates: [
        {
          id: 'tpl-1',
          name: 'Meu padrão',
          description: null,
          usageCount: 2,
          areas: [{ name: 'Frente', positionX: 70, positionY: 30, logoWidth: 9, logoHeight: 6 }],
        },
      ],
    });

    render(<MockupTemplatesMenu areas={[AREA]} onAreasChange={onAreasChange} />);
    fireEvent.keyDown(screen.getByRole('button', { name: /Templates/ }), { key: 'Enter' });
    fireEvent.click(screen.getByText('Meu padrão'));

    expect(onAreasChange).toHaveBeenCalledTimes(1);
    const areasAplicadas = onAreasChange.mock.calls[0]?.[0] as PersonalizationArea[];
    expect(naIndice(areasAplicadas, 0).positionX).toBe(70);
    expect(mocks.somarUso).toHaveBeenCalledWith({ id: 'tpl-1', usageCount: 2 });
  });
});

describe('templates internos', () => {
  it('traz pelo menos um molde pronto para quem nunca salvou nada', () => {
    expect(TEMPLATES_INTERNOS.length).toBeGreaterThan(0);
    for (const template of TEMPLATES_INTERNOS) {
      expect(template.areas.length).toBeGreaterThan(0);
    }
  });

  it('traduz 42501 em frase, sem vazar SQL', async () => {
    const { mensagemDeFalhaNoTemplate } = await vi.importActual<
      typeof import('@/hooks/useMockupTemplates')
    >('@/hooks/useMockupTemplates');

    expect(mensagemDeFalhaNoTemplate({ code: '42501' })).toContain('não tem permissão');
    expect(mensagemDeFalhaNoTemplate(new Error('falha de rede'))).toBe('falha de rede');
  });
});
