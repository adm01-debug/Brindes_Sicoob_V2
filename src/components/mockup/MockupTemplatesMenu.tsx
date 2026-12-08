import { useState } from 'react';
import { AlertCircle, Briefcase, Coffee, Shirt, User } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  useMockupTemplates,
  type MockupTemplate,
  type MockupTemplateArea,
} from '@/hooks/useMockupTemplates';
import type { PersonalizationArea } from './MultiAreaManager';
import { SaveTemplateDialog } from './SaveTemplateDialog';
import { TemplateSelector, type ProductTemplate } from './TemplateSelector';

interface MockupTemplatesMenuProps {
  areas: PersonalizationArea[];
  onAreasChange: (areas: PersonalizationArea[]) => void;
}

export const TEMPLATES_INTERNOS: readonly ProductTemplate[] = [
  {
    id: 'interno-camiseta-peito',
    name: 'Camiseta — peito',
    icon: Shirt,
    areas: [{ name: 'Frente', positionX: 50, positionY: 38, logoWidth: 10, logoHeight: 8 }],
  },
  {
    id: 'interno-caneca-lateral',
    name: 'Caneca — lateral',
    icon: Coffee,
    areas: [{ name: 'Lateral', positionX: 50, positionY: 50, logoWidth: 7, logoHeight: 5 }],
  },
  {
    id: 'interno-frente-e-costas',
    name: 'Frente e costas',
    icon: Briefcase,
    areas: [
      { name: 'Frente', positionX: 50, positionY: 38, logoWidth: 10, logoHeight: 8 },
      { name: 'Costas', positionX: 50, positionY: 35, logoWidth: 20, logoHeight: 14 },
    ],
  },
];

/**
 * Aplica a geometria do template nas áreas que o produto já tem, casando por
 * ordem. Nome, logo e os limites oficiais da área ficam como estão: as áreas
 * vêm do cadastro do produto e não são criadas nem renomeadas aqui.
 */
export function aplicarTemplateNasAreas(
  areas: PersonalizationArea[],
  moldes: readonly MockupTemplateArea[],
): PersonalizationArea[] {
  return areas.map((area, indice) => {
    const molde = moldes[indice];
    if (!molde) return area;
    return {
      ...area,
      positionX: molde.positionX,
      positionY: molde.positionY,
      logoWidth: molde.logoWidth,
      logoHeight: molde.logoHeight,
      logoRotation: molde.logoRotation ?? area.logoRotation,
      logoScale: molde.logoScale ?? area.logoScale,
    };
  });
}

function templatesDoUsuario(templates: MockupTemplate[] | undefined): ProductTemplate[] {
  return (templates ?? []).map((template) => ({
    id: template.id,
    name: template.name,
    icon: User,
    areas: template.areas,
    isCustom: true,
  }));
}

function areasParaSalvar(areas: PersonalizationArea[]): MockupTemplateArea[] {
  return areas.map((area) => ({
    name: area.name,
    positionX: area.positionX,
    positionY: area.positionY,
    logoWidth: area.logoWidth,
    logoHeight: area.logoHeight,
    logoRotation: area.logoRotation,
    logoScale: area.logoScale,
  }));
}

function FalhaDeLeitura({
  mensagem,
  onTentarDeNovo,
}: {
  mensagem: string;
  onTentarDeNovo: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex-1 rounded-md border border-destructive/40 bg-destructive/5 p-2 text-xs text-destructive"
    >
      <p className="flex items-center gap-1 font-medium">
        <AlertCircle className="h-3.5 w-3.5" /> Não foi possível carregar seus templates: {mensagem}
      </p>
      <p className="mt-1">Isto não significa que você não tem templates salvos.</p>
      <Button variant="outline" size="sm" className="mt-2 h-7" onClick={onTentarDeNovo}>
        Tentar de novo
      </Button>
    </div>
  );
}

type AcoesDoMenu = ReturnType<typeof useMockupTemplates>;

function useAcoesDeTemplate(
  areas: PersonalizationArea[],
  onAreasChange: (areas: PersonalizationArea[]) => void,
  menu: AcoesDoMenu,
) {
  const [dialogoAberto, setDialogoAberto] = useState(false);
  const [nome, setNome] = useState('');

  const aplicar = (template: ProductTemplate) => {
    if (areas.length === 0) {
      toast.error('Selecione um produto com áreas de personalização primeiro.');
      return;
    }
    onAreasChange(aplicarTemplateNasAreas(areas, template.areas));
    toast.success(`Template "${template.name}" aplicado`);
    const salvo = (menu.templates ?? []).find((item) => item.id === template.id);
    if (salvo) menu.registerUse.mutate({ id: salvo.id, usageCount: salvo.usageCount });
  };

  const salvar = async () => {
    if (!nome.trim()) {
      toast.error('Dê um nome ao template.');
      return;
    }
    try {
      await menu.saveTemplate.mutateAsync({ name: nome.trim(), areas: areasParaSalvar(areas) });
      setNome('');
      setDialogoAberto(false);
    } catch {
      // O hook já exibe a mensagem do servidor e o diálogo continua aberto.
    }
  };

  return { dialogoAberto, setDialogoAberto, nome, setNome, aplicar, salvar };
}

export function MockupTemplatesMenu({ areas, onAreasChange }: MockupTemplatesMenuProps) {
  const menu = useMockupTemplates();
  const acoes = useAcoesDeTemplate(areas, onAreasChange, menu);

  if (menu.error) {
    return (
      <FalhaDeLeitura
        mensagem={menu.error instanceof Error ? menu.error.message : 'erro desconhecido'}
        onTentarDeNovo={() => void menu.refetch()}
      />
    );
  }

  return (
    <>
      <TemplateSelector
        builtInTemplates={[...TEMPLATES_INTERNOS]}
        customTemplates={templatesDoUsuario(menu.templates)}
        onApply={acoes.aplicar}
        onDeleteCustom={(templateId) => menu.deleteTemplate.mutate(templateId)}
        onSaveClick={() => acoes.setDialogoAberto(true)}
        hasAreas={areas.length > 0}
      />
      <SaveTemplateDialog
        open={acoes.dialogoAberto}
        onOpenChange={acoes.setDialogoAberto}
        templateName={acoes.nome}
        onTemplateNameChange={acoes.setNome}
        onSave={acoes.salvar}
        areas={areas}
      />
    </>
  );
}
