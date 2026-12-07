import { useState } from 'react';
import { LayoutTemplate, Trash2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SaveTemplateDialog } from './SaveTemplateDialog';
import {
  useMockupTemplates,
  type MockupTemplate,
  type MockupTemplateArea,
} from '@/hooks/useMockupTemplates';
import type { PersonalizationArea } from './MultiAreaManager';

export function toTemplateAreas(areas: PersonalizationArea[]): MockupTemplateArea[] {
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

export function fromTemplateAreas(areas: MockupTemplateArea[]): PersonalizationArea[] {
  return areas.map((area, index) => ({
    id: `tpl-${Date.now()}-${index}`,
    name: area.name,
    positionX: area.positionX,
    positionY: area.positionY,
    logoWidth: area.logoWidth,
    logoHeight: area.logoHeight,
    logoRotation: area.logoRotation,
    logoScale: area.logoScale,
    logoPreview: null,
  }));
}

interface MockupTemplateMenuProps {
  /** Áreas atuais do editor. */
  currentAreas: PersonalizationArea[];
  /** Aplica um template ao editor (substitui as áreas). */
  onApply: (areas: PersonalizationArea[]) => void;
}

/** Salva a configuração de posicionamento atual e reaplica depois em outro produto ou cliente. */
export function MockupTemplateMenu({ currentAreas, onApply }: MockupTemplateMenuProps) {
  const { templates, isLoading, saveTemplate, deleteTemplate, registerUse } = useMockupTemplates();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState('');

  const handleSave = () => {
    if (!name.trim() || !currentAreas.length) return;
    saveTemplate.mutate(
      { name: name.trim(), areas: toTemplateAreas(currentAreas) },
      { onSuccess: () => { setDialogOpen(false); setName(''); } },
    );
  };

  const handleApply = (template: MockupTemplate) => {
    onApply(fromTemplateAreas(template.areas));
    registerUse.mutate({ id: template.id, usageCount: template.usageCount });
  };

  const hasTemplates = Boolean(templates?.length);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="gap-1">
            <LayoutTemplate className="h-4 w-4" /> Templates
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel>Meus templates</DropdownMenuLabel>
          {isLoading ? (
            <DropdownMenuItem disabled>Carregando…</DropdownMenuItem>
          ) : !hasTemplates ? (
            <DropdownMenuItem disabled>Nenhum template salvo</DropdownMenuItem>
          ) : (
            templates?.map((template) => (
              <DropdownMenuItem
                key={template.id}
                className="flex items-center justify-between gap-2"
                onSelect={() => handleApply(template)}
              >
                <span className="truncate">{template.name}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 shrink-0"
                  aria-label={`Excluir template ${template.name}`}
                  onClick={(event) => { event.stopPropagation(); deleteTemplate.mutate(template.id); }}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </DropdownMenuItem>
            ))
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={!currentAreas.length} onSelect={() => setDialogOpen(true)}>
            <Save className="mr-2 h-4 w-4" /> Salvar configuração atual
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <SaveTemplateDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        templateName={name}
        onTemplateNameChange={setName}
        onSave={handleSave}
        areas={currentAreas}
      />
    </>
  );
}

export default MockupTemplateMenu;