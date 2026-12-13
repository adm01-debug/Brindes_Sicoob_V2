import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { requireOrderId } from '@/hooks/orders/require-order-id';
import { productionReadinessQueryKey } from '@/hooks/orders/extensions/useOrderProductionReadiness';

export interface OrderPilotApproval {
  id: string;
  version: number;
  status: 'pending' | 'approved' | 'rejected' | 'revision';
  photo_url: string | null;
  feedback: string | null;
  identity_snapshot: Record<string, unknown>;
  is_latest: boolean;
  file_path: string;
  file_sha256: string;
  // PLB-18: `null` = arte do pedido inteiro (fluxo historico).
  sicoob_order_item_id: string | null;
  personalization_snapshot: Record<string, unknown> | unknown[] | null;
  mockup_id: string | null;
  previous_file_sha256: string | null;
  previous_personalization_snapshot: Record<string, unknown> | unknown[] | null;
  has_previous: boolean;
}

const ARTWORK_SELECT =
  'id, version, status, file_path, file_sha256, feedback, identity_snapshot, is_latest, sicoob_order_item_id, personalization_snapshot, mockup_id';

export interface OrderArtworkItem {
  id: string;
  product_name: string;
  product_sku: string | null;
  quantity: number;
  color_name: string | null;
  size_code: string | null;
  personalization_snapshot: Record<string, unknown> | unknown[] | null;
}

export const artworkQueryKey = (orderId?: string) => ['sicoob-order-artwork', orderId] as const;
const orderArtworkItemsQueryKey = (orderId?: string) =>
  ['sicoob-order-artwork', orderId, 'items'] as const;
const MAX_ARTWORK_BYTES = 20 * 1024 * 1024;
const ALLOWED_ARTWORK_TYPES = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp']);
const ALLOWED_ARTWORK_EXTENSIONS = new Set(['pdf', 'png', 'jpg', 'jpeg', 'webp']);

function assertArtworkFile(file: File): void {
  const extension = file.name.split('.').pop()?.toLowerCase() || '';
  if (!ALLOWED_ARTWORK_EXTENSIONS.has(extension) || !ALLOWED_ARTWORK_TYPES.has(file.type)) {
    throw new Error('Envie uma arte em PDF, PNG, JPG ou WebP.');
  }
  if (file.size <= 0 || file.size > MAX_ARTWORK_BYTES) {
    throw new Error('A arte precisa ter conteúdo e no máximo 20 MB.');
  }
}

export function useOrderPilotApprovals(orderId?: string) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: artworkQueryKey(orderId),
    queryFn: async () => {
      // Mesma fonte para todos os itens: a lista plana (tabela + comparacao com a
      // versao anterior) e o agrupamento por item para a tela.
      const { data: changes, error } = await supabase
        .from('sicoob_order_artwork_version_changes')
        .select('id, previous_file_sha256, previous_personalization_snapshot, has_previous')
        .eq('order_id', requireOrderId(orderId));
      if (error) throw error;
      const comparisonById = new Map(
        (changes || []).map(row => [row.id as string, row]),
      );

      const { data, error: versionsError } = await supabase
        .from('sicoob_order_artwork_versions')
        .select(ARTWORK_SELECT)
        .eq('order_id', requireOrderId(orderId))
        .order('version', { ascending: false });
      if (versionsError) throw versionsError;

      return Promise.all((data || []).map(async artwork => {
        const { data: signed, error: signedError } = await supabase.storage
          .from('sicoob-order-documents').createSignedUrl(artwork.file_path, 300);
        if (signedError) throw signedError;
        const previous = comparisonById.get(artwork.id);
        return {
          ...artwork,
          photo_url: signed.signedUrl,
          previous_file_sha256: previous?.previous_file_sha256 ?? null,
          previous_personalization_snapshot: previous?.previous_personalization_snapshot ?? null,
          has_previous: previous?.has_previous ?? false,
        } as OrderPilotApproval;
      }));
    },
    enabled: Boolean(orderId),
    staleTime: 4 * 60_000,
    refetchInterval: 4 * 60_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  // PLB-18: arte por item precisa da lista de itens do pedido para escolher o
  // escopo do envio e exibir a especificacao congelada de cada versao.
  const itemsQuery = useQuery({
    queryKey: orderArtworkItemsQueryKey(orderId),
    queryFn: async (): Promise<OrderArtworkItem[]> => {
      const { data, error } = await supabase
        .from('sicoob_order_items')
        .select('id, product_name, product_sku, quantity, color_name, size_code, personalization_snapshot')
        .eq('order_id', requireOrderId(orderId))
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data || []) as OrderArtworkItem[];
    },
    enabled: Boolean(orderId),
    staleTime: 4 * 60_000,
  });

  const updateApprovalStatus = useMutation({
    mutationFn: async (payload: { id: string; status: 'approved' | 'rejected' | 'revision'; feedback?: string }) => {
      const { error } = await supabase.rpc('decide_sicoob_order_artwork', {
        p_artwork_id: payload.id,
        p_status: payload.status,
        p_feedback: payload.feedback?.trim() || undefined,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: artworkQueryKey(orderId) });
      toast.success('Decisão da arte registrada');
    },
    onError: (error: Error) => toast.error('Não foi possível decidir a arte', { description: error.message }),
  });

  const uploadArtwork = useMutation({
    mutationFn: async (payload: File | { file: File; itemId?: string | null }) => {
      if (!orderId) throw new Error('Pedido não informado.');
      const { file, itemId } = payload instanceof File ? { file: payload, itemId: null } : payload;
      assertArtworkFile(file);
      // A arte passa pela quarentena e pelo scanner antimalware da ingestão.
      // Finalidade `artwork_pdf` para PDF e `artwork` para imagem: o servidor
      // não confia no MIME nem no hash informados pelo navegador.
      const purpose = file.type === 'application/pdf' ? 'artwork_pdf' : 'artwork';
      const form = new FormData();
      form.append('orderId', orderId);
      form.append('purpose', purpose);
      // PLB-18: com item, a versao congela a especificacao daquele item.
      if (itemId) form.append('itemId', itemId);
      form.append('file', file);
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) throw new Error('Sessão expirada. Entre novamente para enviar a arte.');
      const { data, error: invokeError } = await supabase.functions.invoke('sicoob-document-ingest', {
        body: form,
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (invokeError) throw invokeError;
      return data as { documentId: string; path: string; sha256: string };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: artworkQueryKey(orderId) });
      queryClient.invalidateQueries({ queryKey: productionReadinessQueryKey(orderId) });
      toast.success('Nova versão da arte enviada para aprovação');
    },
    onError: (uploadError: Error) => toast.error('Não foi possível enviar a arte', {
      description: uploadError.message,
    }),
  });

  return {
    approvals: query.data,
    items: itemsQuery.data,
    isLoading: query.isLoading,
    error: query.error,
    updateApprovalStatus,
    uploadArtwork,
  };
}
