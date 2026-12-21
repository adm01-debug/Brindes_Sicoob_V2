import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

/**
 * Vínculo vendedor ↔ responsável no CRM nativo (`seller_crm_map`, RLS can_manage_connections).
 * O responsável é resolvido pelo e-mail; `legacy_bitrix_seller_id` é só histórico.
 */
export interface SellerCrmLink {
  email: string;
  legacy_bitrix_seller_id: number | null;
  user_id: string | null;
  ativo: boolean;
  color_hex: string | null;
  updated_at: string;
}

const QUERY_KEY = ['seller-crm-map'] as const;
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COLOR_HEX_SHAPE = /^#[0-9A-Fa-f]{6}$/;
const SELECTED_COLUMNS = 'email, legacy_bitrix_seller_id, user_id, ativo, color_hex, updated_at';

export type SellerCrmInput = { email: string; color_hex: string | null };

/** Valida o formulário do vínculo; devolve a mensagem de erro ou os valores normalizados. */
export function parseSellerCrmInput(
  emailText: string,
  colorText?: string,
): { error: string } | { value: SellerCrmInput } {
  const email = emailText.trim().toLowerCase();
  if (!EMAIL_SHAPE.test(email) || email.length > 254) return { error: 'Informe um e-mail válido.' };
  const color = (colorText ?? '').trim();
  if (color && !COLOR_HEX_SHAPE.test(color)) return { error: 'A cor deve estar no formato hexadecimal, ex: #1E90FF.' };
  return { value: { email, color_hex: color ? color.toUpperCase() : null } };
}

export function useSellerCrmMap() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: QUERY_KEY });

  const list = useQuery({
    queryKey: QUERY_KEY,
    queryFn: async (): Promise<SellerCrmLink[]> => {
      const { data, error } = await supabase
        .from('seller_crm_map')
        .select(SELECTED_COLUMNS)
        .order('email', { ascending: true });
      if (error) throw error;
      return (data ?? []) as SellerCrmLink[];
    },
  });

  const save = useMutation({
    mutationFn: async (link: SellerCrmInput & { ativo?: boolean }) => {
      const { error } = await supabase.from('seller_crm_map').upsert(
        {
          email: link.email,
          color_hex: link.color_hex,
          ativo: link.ativo ?? true,
          updated_at: new Date().toISOString(),
          updated_by: user?.id ?? null,
        },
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
      const { error } = await supabase.from('seller_crm_map').delete().eq('email', email);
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