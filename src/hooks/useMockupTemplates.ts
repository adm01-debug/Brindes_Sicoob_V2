import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';

export const MOCKUP_TEMPLATES_KEY = 'mockup-templates';

const COLUNAS = 'id, name, description, personalization_areas, usage_count';

export interface MockupTemplateArea {
  name: string;
  positionX: number;
  positionY: number;
  logoWidth: number;
  logoHeight: number;
  logoRotation?: number;
  logoScale?: number;
}

export interface MockupTemplate {
  id: string;
  name: string;
  description: string | null;
  areas: MockupTemplateArea[];
  usageCount: number;
}

export interface SaveMockupTemplateInput {
  name: string;
  description?: string | null;
  areas: MockupTemplateArea[];
}

export function mensagemDeFalhaNoTemplate(error: unknown): string {
  const codigo = (error as { code?: string } | null)?.code;
  if (codigo === '42501') {
    return 'Seu perfil não tem permissão para salvar templates de mockup.';
  }
  if (codigo === '23505') {
    return 'Você já tem um template com este nome.';
  }
  return error instanceof Error ? error.message : 'Não foi possível salvar o template.';
}

function numero(valor: unknown, padrao: number): number {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : padrao;
}

function numeroOpcional(valor: unknown): number | undefined {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : undefined;
}

/** O jsonb do banco é dado externo: só entra em tela o que tem forma de área. */
function areasDoRegistro(valor: unknown): MockupTemplateArea[] {
  if (!Array.isArray(valor)) return [];
  return valor
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((item) => ({
      name: typeof item.name === 'string' && item.name.trim() ? item.name : 'Área',
      positionX: numero(item.positionX, 50),
      positionY: numero(item.positionY, 50),
      logoWidth: numero(item.logoWidth, 5),
      logoHeight: numero(item.logoHeight, 3),
      logoRotation: numeroOpcional(item.logoRotation),
      logoScale: numeroOpcional(item.logoScale),
    }));
}

async function listarTemplates(userId: string): Promise<MockupTemplate[]> {
  const { data, error } = await supabase
    .from('mockup_templates')
    .select(COLUNAS)
    .eq('user_id', userId)
    .order('usage_count', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((linha) => ({
    id: linha.id,
    name: linha.name,
    description: linha.description,
    areas: areasDoRegistro(linha.personalization_areas),
    usageCount: linha.usage_count,
  }));
}

async function inserirTemplate(userId: string, input: SaveMockupTemplateInput): Promise<void> {
  const { error } = await supabase.from('mockup_templates').insert({
    user_id: userId,
    name: input.name,
    description: input.description ?? null,
    personalization_areas: input.areas as unknown as Json,
  });
  if (error) throw error;
}

async function removerTemplate(templateId: string): Promise<void> {
  const { error } = await supabase.from('mockup_templates').delete().eq('id', templateId);
  if (error) throw error;
}

async function somarUso(template: Pick<MockupTemplate, 'id' | 'usageCount'>): Promise<void> {
  const { error } = await supabase
    .from('mockup_templates')
    .update({ usage_count: template.usageCount + 1 })
    .eq('id', template.id);
  if (error) throw error;
}

export function useMockupTemplates() {
  const { user } = useAuth();
  const userId = user?.id;
  const queryClient = useQueryClient();
  const invalidar = () =>
    queryClient.invalidateQueries({ queryKey: [MOCKUP_TEMPLATES_KEY, userId] });

  const query = useQuery({
    queryKey: [MOCKUP_TEMPLATES_KEY, userId],
    queryFn: () => listarTemplates(userId as string),
    enabled: Boolean(userId),
  });

  const saveTemplate = useMutation({
    mutationFn: (input: SaveMockupTemplateInput) => inserirTemplate(userId as string, input),
    onSuccess: () => {
      toast.success('Template salvo');
      invalidar();
    },
    onError: (error) => toast.error(mensagemDeFalhaNoTemplate(error)),
  });

  const deleteTemplate = useMutation({
    mutationFn: removerTemplate,
    onSuccess: () => {
      toast.success('Template excluído');
      invalidar();
    },
    onError: (error) => toast.error(mensagemDeFalhaNoTemplate(error)),
  });

  const registerUse = useMutation({
    mutationFn: somarUso,
    onSuccess: invalidar,
  });

  return {
    templates: query.data,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
    saveTemplate,
    deleteTemplate,
    registerUse,
  };
}
