import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import {
  fetchCentralPanel,
  grantCentralMember,
  listCentralMembers,
  listCentrais,
  revokeCentralMember,
  type CentralScope,
} from '@/services/sicoobCentralService';

export const centralKeys = {
  all: ['sicoob_central'] as const,
  list: () => [...centralKeys.all, 'list'] as const,
  members: (centralId: string) => [...centralKeys.all, 'members', centralId] as const,
  panel: (centralId: string, from?: string, to?: string) =>
    [...centralKeys.all, 'panel', centralId, from ?? null, to ?? null] as const,
};

export function useCentrais() {
  return useQuery({ queryKey: centralKeys.list(), queryFn: listCentrais, staleTime: 300_000 });
}

export function useCentralPanel(centralId: string | null, from?: string, to?: string) {
  return useQuery({
    queryKey: centralKeys.panel(centralId ?? '', from, to),
    queryFn: () => fetchCentralPanel(centralId as string, from, to),
    enabled: Boolean(centralId),
    staleTime: 60_000,
  });
}

export function useCentralMembers(centralId: string | null) {
  return useQuery({
    queryKey: centralKeys.members(centralId ?? ''),
    queryFn: () => listCentralMembers(centralId as string),
    enabled: Boolean(centralId),
    staleTime: 30_000,
  });
}

export function useGrantCentralMember(centralId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { userId: string; escopo: CentralScope }) =>
      grantCentralMember({ centralId: centralId as string, userId: input.userId, escopo: input.escopo }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: centralKeys.members(centralId ?? '') });
      toast.success('Acesso à Central concedido');
    },
    onError: (error: unknown) => {
      toast.error('Não foi possível conceder: ' + (error instanceof Error ? error.message : String(error)));
    },
  });
}

export function useRevokeCentralMember(centralId: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (memberId: string) => revokeCentralMember(memberId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: centralKeys.members(centralId ?? '') });
      toast.success('Acesso à Central revogado');
    },
    onError: (error: unknown) => {
      toast.error('Não foi possível revogar: ' + (error instanceof Error ? error.message : String(error)));
    },
  });
}
