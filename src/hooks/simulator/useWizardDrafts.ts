/**
 * useWizardDrafts - Save/load simulator wizard drafts to database
 */

import { useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { untypedFrom } from '@/lib/supabase-untyped';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import type { SimulatorWizardState, SelectedProduct, Personalization } from '@/types/domain/simulator-wizard';
import type { Json } from '@/integrations/supabase/types';

const WIZARD_DRAFTS_QUERY_KEY = ['wizard-drafts'] as const;

/** Linha de `simulator_wizard_drafts` com as colunas do PLA-T043, ainda fora do schema gerado. */
interface WizardDraftRow {
  id?: string;
  user_id: string;
  unit_id?: string | null;
  title?: string;
  product_data?: Json;
  quantity?: number;
  personalizations?: Json;
  wizard_step?: string;
}

export interface WizardDraft {
  id: string;
  title: string;
  product_data: SelectedProduct;
  quantity: number;
  personalizations: Personalization[];
  wizard_step: string;
  created_at: string;
  updated_at: string;
}

export function useWizardDrafts() {
  const queryClient = useQueryClient();
  const { cooperativaId } = useAuth();

  const { data: drafts, isLoading } = useQuery({
    queryKey: [...WIZARD_DRAFTS_QUERY_KEY, cooperativaId],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      // PLA-T043: rascunho vale por ator E unidade. `unit_id` nasceu depois do schema
      // gerado, então a tabela é acessada sem tipos (padrão do repo).
      // Sem unidade ativa (dev, admin) o filtro não é aplicado: esses perfis
      // continuam vendo o que já viam, em vez de uma lista vazia.
      const consulta = untypedFrom<WizardDraftRow>('simulator_wizard_drafts')
        .select('id, title, product_data, quantity, personalizations, wizard_step, created_at, updated_at')
        .eq('user_id', user.id);
      const linhas = await (cooperativaId ? consulta.eq('unit_id', cooperativaId) : consulta)
        .order('updated_at', { ascending: false })
        .limit(20);

      if (linhas.error) throw linhas.error;
      return (linhas.data || []).map(d => ({
        ...d,
        id: d.id as string,
        title: d.title ?? '',
        quantity: d.quantity ?? 1,
        wizard_step: d.wizard_step ?? 'produto',
        created_at: (d as { created_at?: string }).created_at ?? new Date().toISOString(),
        product_data: d.product_data as unknown as SelectedProduct,
        personalizations: (d.personalizations ?? []) as unknown as Personalization[],
      })) as unknown as WizardDraft[];
    },
    staleTime: 5 * 60 * 1000,
  });

  const saveDraftMutation = useMutation({
    mutationFn: async ({ title, state }: { title: string; state: SimulatorWizardState }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Não autenticado');
      if (!state.selectedProduct) throw new Error('Nenhum produto selecionado');

      // PLA-T043: `unit_id` precisa ir no mesmo INSERT — gravar depois exigiria uma
      // segunda escrita e deixaria rascunho sem unidade se ela falhasse.
      const { error } = await untypedFrom<WizardDraftRow>('simulator_wizard_drafts')
        .insert({
          user_id: user.id,
          unit_id: cooperativaId,
          title,
          product_data: state.selectedProduct as unknown as Json,
          quantity: state.quantity,
          personalizations: state.personalizations as unknown as Json,
          wizard_step: state.currentStep,
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: WIZARD_DRAFTS_QUERY_KEY });
      toast.success('Rascunho salvo!');
    },
    onError: (err) => {
      toast.error(`Erro ao salvar: ${err.message}`);
    },
  });

  const deleteDraftMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('simulator_wizard_drafts')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: WIZARD_DRAFTS_QUERY_KEY });
      toast.success('Rascunho excluído');
    },
  });

  const saveDraft = useCallback((title: string, state: SimulatorWizardState) => {
    saveDraftMutation.mutate({ title, state });
  }, [saveDraftMutation]);

  return {
    drafts: drafts || [],
    isLoading,
    saveDraft,
    saveDraftPending: saveDraftMutation.isPending,
    deleteDraft: deleteDraftMutation.mutate,
    deleteDraftPending: deleteDraftMutation.isPending,
  };
}
