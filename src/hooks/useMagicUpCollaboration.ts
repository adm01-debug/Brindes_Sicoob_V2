/**
 * useMagicUpCollaboration — link público (/magic-up-publico/:token) de uma geração Magic Up.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  createPublicShare,
  listActiveShares,
  revokePublicShare,
  type MagicUpPublicShare,
} from "@/services/magic-up/magicUpCollaborationService";

export const MAGIC_UP_SHARE_KEY = "magic-up-public-share";

export function useGenerationShares(generationId: string | null) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const enabled = Boolean(generationId && user?.id);
  const queryKey = [MAGIC_UP_SHARE_KEY, generationId];

  const query = useQuery({
    queryKey,
    queryFn: () => listActiveShares(generationId as string),
    enabled,
    staleTime: 15_000,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey });

  const create = useMutation({
    mutationFn: (input: { allowDownload: boolean; allowComments: boolean; expiresInDays: number | null }) => {
      if (!generationId || !user?.id) throw new Error("Faça login para gerar o link");
      return createPublicShare({ generationId, userId: user.id, ...input });
    },
    onSuccess: invalidate,
    onError: (error: Error) => toast.error(error.message || "Não foi possível gerar o link público"),
  });

  const revoke = useMutation({
    mutationFn: (id: string) => revokePublicShare(id),
    onSuccess: () => {
      toast.success("Link público desativado");
      return invalidate();
    },
    onError: (error: Error) => toast.error(error.message || "Não foi possível revogar o link"),
  });

  return {
    shares: (query.data ?? []) as MagicUpPublicShare[],
    activeShare: (query.data ?? [])[0] ?? null,
    isLoading: query.isLoading,
    create,
    revoke,
  };
}
