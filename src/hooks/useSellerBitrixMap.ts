import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface SellerBitrixLink {
  email: string;
  bitrix_seller_id: number;
  ativo: boolean;
  updated_at: string;
}

const QUERY_KEY = ['seller-bitrix-map'] as const;
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type SellerBitrixInput = { email: string; bitrix_seller_id: number };

/** Valida o formulário do vínculo; devolve a mensagem de erro ou os valores normalizados. */
export function parseSellerBitrixInput(
  emailText: string,
  idText: string,
): { error: string } | { value: SellerBitrixInput } {
  const email = emailText.trim().toLowerCase();
  if (!EMAIL_SHAPE.test(email) || email.length > 254) return { error: 'Informe um e-mail válido.' };
  const id = Number(idText.trim());
  if (!Number.isSafeInteger(id) || id <= 0) return { error: 'O ID do responsável no Bitrix deve ser um número inteiro positivo.' };
  return { value: { email, bitrix_seller_id: id } };
}

/** Vínculo vendedor ↔ responsável no Bitrix24 (tabela seller_bitrix_map, RLS can_manage_connections). */
export function useSellerBitrixMap() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });

  const list = useQuery({
    queryKey: QUERY_KEY,
    queryFn: async (): Promise<SellerBitrixLink[]> => {
      const { data, error } = await supabase
        .from('seller_bitrix_map')
        .select('email, bitrix_seller_id, ativo, updated_at')
        .order('email', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const save = useMutation({
    mutationFn: async (link: SellerBitrixInput & { ativo?: boolean }) => {
      const { error } = await supabase.from('seller_bitrix_map').upsert(
        { ...link, ativo: link.ativo ?? true, updated_at: new Date().toISOString(), updated_by: user?.id ?? null },
        { onConflict: 'email' },
      );
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Vínculo salvo');
      void invalidate();
    },
    onError: (error: Error) => toast.error('Não foi possível salvar o vínculo', { description: error.message }),
  });

  const remove = useMutation({
    mutationFn: async (email: string) => {
      const { error } = await supabase.from('seller_bitrix_map').delete().eq('email', email);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Vínculo removido');
      void invalidate();
    },
    onError: (error: Error) => toast.error('Não foi possível remover o vínculo', { description: error.message }),
  });

  return { list, save, remove };
}
