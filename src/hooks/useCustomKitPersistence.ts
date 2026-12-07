/**
 * Custom Kit Persistence Hook
 * CRUD para a tabela custom_kits (banco local)
 */

import { useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import type { KitState } from '@/lib/kit-builder';
import { buildCustomKitPayload } from '@/lib/kit-builder/custom-kit-payload';
import { CUSTOM_KIT_STATUS } from '@/lib/kit-builder/status';
import { updateWithOptimisticLock } from '@/hooks/useKitAutoSave';

// ============================================
// TYPES
// ============================================

export interface CustomKitRow {
  id: string;
  user_id: string;
  name: string;
  status: string;
  box_data: Record<string, unknown> | null;
  items_data: Record<string, unknown>[];
  kit_type: string;
  personalization_data: Record<string, unknown>;
  kit_quantity: number;
  box_price: number;
  items_price: number;
  personalization_price: number;
  total_price: number;
  volume_usage_percent: number;
  color: string;
  icon: string;
  tag: string | null;
  description: string | null;
  is_favorite: boolean;
  is_pinned: boolean;
  last_used_at: string | null;
  created_at: string;
  updated_at: string;
}

const QUERY_KEY = ['custom-kits'] as const;

async function persistCustomKit(
  userId: string,
  kitId: string | undefined,
  payload: ReturnType<typeof buildCustomKitPayload>,
  expectedUpdatedAt: string | null = null,
) {
  if (kitId) {
    // Mesma trava do autosave: se a linha saiu da versão que esta aba conhece,
    // a gravação é recusada em vez de apagar em silêncio o que a outra aba fez.
    const { updatedAt } = await updateWithOptimisticLock(payload, kitId, userId, expectedUpdatedAt);
    return { id: kitId, updated_at: updatedAt };
  }
  const { data, error } = await supabase.from('custom_kits').insert(payload).select().single();
  if (error) throw error;
  return data;
}

// ============================================
// HOOK
// ============================================

export function useCustomKitPersistence() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Lista os kits do usuário
  const { data: savedKits = [], isLoading: isLoadingKits } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from('custom_kits')
        .select('id, user_id, name, status, kit_type, box_data, items_data, personalization_data, kit_quantity, box_price, items_price, personalization_price, total_price, volume_usage_percent, color, icon, tag, description, is_favorite, is_pinned, last_used_at, created_at, updated_at')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false });

      if (error) throw error;
      return (data || []) as unknown as CustomKitRow[];
    },
    enabled: !!user?.id,
    staleTime: 30_000,
  });

  // Salvar kit (insert ou update)
  const saveMutation = useMutation({
    mutationFn: async ({ kitId, kitState, kitQuantity, expectedUpdatedAt }: {
      kitId?: string;
      kitState: KitState;
      kitQuantity: number;
      expectedUpdatedAt?: string | null;
    }) => {
      if (!user?.id) throw new Error('Usuário não autenticado');

      return persistCustomKit(
        user.id,
        kitId,
        buildCustomKitPayload(user.id, kitState, kitQuantity),
        expectedUpdatedAt ?? null,
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEY });
      toast.success('Kit salvo com sucesso!');
    },
    onError: (err: Error) => {
      toast.error(`Erro ao salvar kit: ${err.message}`);
    },
  });

  // Deletar kit
  const deleteMutation = useMutation({
    mutationFn: async (kitId: string) => {
      if (!user?.id) throw new Error('Usuário não autenticado');
      const { error } = await supabase
        .from('custom_kits')
        .delete()
        .eq('id', kitId)
        .eq('user_id', user.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEY });
      toast.success('Kit removido');
    },
    onError: (err: Error) => {
      toast.error(`Erro ao remover: ${err.message}`);
    },
  });

  // Arquivar/desarquivar. O estado `archived` existe no banco desde o gatilho
  // trg_validate_kit_status, mas nada o produzia: o vendedor não tinha como
  // tirar um kit velho da biblioteca sem apagar de vez.
  const archiveMutation = useMutation({
    mutationFn: async ({ kitId, archived }: { kitId: string; archived: boolean }) => {
      if (!user?.id) throw new Error('Usuário não autenticado');
      const { error } = await supabase
        .from('custom_kits')
        .update({
          status: archived ? CUSTOM_KIT_STATUS.ARCHIVED : CUSTOM_KIT_STATUS.READY,
          is_pinned: false,
        } as never)
        .eq('id', kitId)
        .eq('user_id', user.id);
      if (error) throw error;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEY });
      // A biblioteca (KitLibraryPage) usa a chave ['custom-kits', userId].
      queryClient.invalidateQueries({ queryKey: ['custom-kits'] });
      toast.success(variables.archived ? 'Kit arquivado' : 'Kit restaurado');
    },
    onError: (err: Error) => {
      toast.error(`Erro ao arquivar: ${err.message}`);
    },
  });

  const saveKit = useCallback(
    (kitState: KitState, kitQuantity: number, kitId?: string, expectedUpdatedAt?: string | null) =>
      saveMutation.mutateAsync({ kitId, kitState, kitQuantity, expectedUpdatedAt }),
    [saveMutation]
  );

  const archiveKit = useCallback(
    (kitId: string, archived: boolean) => archiveMutation.mutateAsync({ kitId, archived }),
    [archiveMutation]
  );

  const deleteKit = useCallback(
    (kitId: string) => deleteMutation.mutateAsync(kitId),
    [deleteMutation]
  );

  /** Marca o kit como recém-usado (best-effort). */
  const bumpLastUsed = useCallback(async (kitId: string) => {
    if (!user?.id) return;
    try {
      await supabase
        .from('custom_kits')
        .update({ last_used_at: new Date().toISOString() } as never)
        .eq('id', kitId)
        .eq('user_id', user.id);
      queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    } catch {
      /* best-effort */
    }
  }, [user?.id, queryClient]);

  /** Fixa/desfixa kit em destaque (apenas 1 por usuário). */
  // Uma única operação no servidor. Os dois UPDATE separados que existiam aqui
  // não eram atômicos: entre desafixar o anterior e fixar o novo, duas abas ou
  // dois cliques rápidos deixavam dois kits em destaque, ou nenhum, e o índice
  // único idx_custom_kits_one_pinned_per_user passava a rejeitar a escrita.
  const togglePinned = useCallback(async (kitId: string, value: boolean) => {
    if (!user?.id) return;
    try {
      const { error } = await supabase.rpc('set_custom_kit_pinned', {
        p_kit_id: kitId,
        p_pinned: value,
      });
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: QUERY_KEY });
      toast.success(value ? 'Kit fixado em destaque' : 'Kit desafixado');
    } catch {
      toast.error('Erro ao alterar destaque');
    }
  }, [user?.id, queryClient]);

  return {
    savedKits,
    isLoadingKits,
    saveKit,
    deleteKit,
    archiveKit,
    bumpLastUsed,
    togglePinned,
    isSaving: saveMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}
