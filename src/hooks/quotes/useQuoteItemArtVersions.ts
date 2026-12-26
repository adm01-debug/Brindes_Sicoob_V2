/**
 * PLB-18 — lista/envia/revisa versões de arte de um item de proposta e
 * expõe a comparação entre a especificação congelada em cada versão e a
 * especificação atual do item.
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import type { ArtFileAttachment } from "@/components/mockup/ArtFileUpload";
import {
  listQuoteItemArtVersions,
  fetchQuoteItemCurrentSpec,
  uploadQuoteItemArtVersion,
  reviewQuoteItemArtVersion,
  diffSpecSnapshot,
  type ArtReviewStatus,
  type QuoteItemSpecSnapshot,
} from "@/services/quoteItemArtVersionService";

export interface UseQuoteItemArtVersionsReturn {
  versions: ArtFileAttachment[];
  currentSpec: QuoteItemSpecSnapshot | null;
  isLoading: boolean;
  error: Error | null;
  isUploading: boolean;
  isReviewing: boolean;
  upload: (file: File) => Promise<void>;
  review: (attachmentId: string, status: ArtReviewStatus, notes?: string) => Promise<void>;
  diffFor: (version: ArtFileAttachment) => ReturnType<typeof diffSpecSnapshot>;
  refetch: () => void;
}

function useArtVersionMutations(quoteItemId: string | null | undefined, invalidate: () => void) {
  const { user } = useAuth();

  const uploadMutation = useMutation({
    mutationFn: (file: File) => {
      if (!quoteItemId) throw new Error("quoteItemId é obrigatório");
      if (!user?.id) throw new Error("Faça login para enviar arte");
      return uploadQuoteItemArtVersion(file, { userId: user.id, quoteItemId });
    },
    onSuccess: invalidate,
  });

  const reviewMutation = useMutation({
    mutationFn: ({ attachmentId, status, notes }: { attachmentId: string; status: ArtReviewStatus; notes?: string }) =>
      reviewQuoteItemArtVersion(attachmentId, status, notes),
    onSuccess: invalidate,
  });

  return { uploadMutation, reviewMutation };
}

export function useQuoteItemArtVersions(quoteItemId: string | null | undefined): UseQuoteItemArtVersionsReturn {
  const queryClient = useQueryClient();
  const queryKey = ["quote-item-art-versions", quoteItemId] as const;
  const specQueryKey = ["quote-item-art-current-spec", quoteItemId] as const;

  const versionsQuery = useQuery({
    queryKey,
    queryFn: () => listQuoteItemArtVersions(quoteItemId as string),
    enabled: Boolean(quoteItemId),
    // SIC-070: salvar o orcamento pode invalidar a versao no banco.
    refetchOnMount: "always",
  });

  const specQuery = useQuery({
    queryKey: specQueryKey,
    queryFn: () => fetchQuoteItemCurrentSpec(quoteItemId as string),
    enabled: Boolean(quoteItemId),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey });
    queryClient.invalidateQueries({ queryKey: specQueryKey });
  };

  const { uploadMutation, reviewMutation } = useArtVersionMutations(quoteItemId, invalidate);

  return {
    versions: versionsQuery.data ?? [],
    currentSpec: specQuery.data ?? null,
    isLoading: versionsQuery.isLoading || specQuery.isLoading,
    error: (versionsQuery.error as Error | null) ?? (specQuery.error as Error | null),
    isUploading: uploadMutation.isPending,
    isReviewing: reviewMutation.isPending,
    upload: async (file: File) => {
      await uploadMutation.mutateAsync(file);
    },
    review: async (attachmentId: string, status: ArtReviewStatus, notes?: string) => {
      await reviewMutation.mutateAsync({ attachmentId, status, notes });
    },
    diffFor: (version: ArtFileAttachment) => diffSpecSnapshot(version.spec_snapshot, specQuery.data ?? null),
    refetch: () => {
      versionsQuery.refetch();
      specQuery.refetch();
    },
  };
}
