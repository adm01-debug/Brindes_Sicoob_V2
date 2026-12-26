/**
 * Criação autenticada de orçamento a partir do Kit Builder.
 * O navegador envia somente identidade, IDs e quantidades; preço, estoque e
 * técnicas são revalidados no catálogo pela Edge Function antes da RPC atômica.
 */

import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { KitState } from '@/hooks/useKitBuilder';
import type { FreightQuote } from '@/lib/freight-estimate';
import { buildKitQuotePayload, kitQuoteFingerprint } from './kitQuoteRequest';

interface KitQuoteResponse {
  quoteId?: unknown;
  quoteNumber?: unknown;
  total?: unknown;
  stockReserved?: unknown;
  error?: unknown;
}

async function functionErrorMessage(error: unknown, response: KitQuoteResponse): Promise<string> {
  if (typeof response.error === 'string') return response.error;
  const context = (error as { context?: unknown } | null)?.context;
  if (context instanceof Response) {
    try {
      const payload = (await context.clone().json()) as { error?: unknown };
      if (typeof payload.error === 'string') return payload.error;
    } catch {
      // A resposta pode não ser JSON; nesse caso preservamos a mensagem do SDK.
    }
  }
  return error instanceof Error ? error.message : 'Não foi possível concluir a criação.';
}

async function createKitQuote(
  payload: ReturnType<typeof buildKitQuotePayload> & { idempotencyKey: string },
) {
  const { data, error } = await supabase.functions.invoke('sicoob-kit-quote', { body: payload });
  const response = (data ?? {}) as KitQuoteResponse;
  if (error) throw new Error(await functionErrorMessage(error, response));
  if (typeof response.error === 'string') throw new Error(response.error);
  if (typeof response.quoteId !== 'string') {
    throw new Error('A criação não retornou um orçamento válido.');
  }
  return response as KitQuoteResponse & { quoteId: string };
}

function idempotencyKey(current: { fingerprint: string; key: string } | null, fingerprint: string) {
  return current?.fingerprint === fingerprint ? current : { fingerprint, key: crypto.randomUUID() };
}

function notifyQuoteCreated(response: KitQuoteResponse) {
  const quoteNumber = typeof response.quoteNumber === 'string' ? response.quoteNumber : 'criado';
  toast.success(`Orçamento ${quoteNumber} criado!`, {
    description:
      'Preços e disponibilidade foram conferidos agora. O estoque permanece consultivo até a confirmação.',
  });
}

/** PLB-09: leva a cotação escolhida no montador para o orçamento recém-criado. */
export function freightQuerySuffix(freightQuote: FreightQuote | null | undefined): string {
  if (!freightQuote || !(freightQuote.total > 0)) return '';
  const params = new URLSearchParams({ frete: freightQuote.total.toFixed(2) });
  if (freightQuote.uf) params.set('freteUf', freightQuote.uf);
  return `?${params.toString()}`;
}

export function useKitBuilderQuote() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [isCreatingQuote, setIsCreatingQuote] = useState(false);
  const idempotencyRef = useRef<{ fingerprint: string; key: string } | null>(null);

  const handleAddToQuote = async (
    kitState: KitState,
    kitQuantity: number,
    freightQuote?: FreightQuote | null,
  ) => {
    if (!user?.id) {
      toast.error('Você precisa estar logado para criar um orçamento.');
      return;
    }

    setIsCreatingQuote(true);
    try {
      // PLB-09: o frete vai no payload; a URL abaixo continua por compatibilidade.
      const candidate = buildKitQuotePayload(kitState, kitQuantity, 'pending', freightQuote);
      const fingerprint = kitQuoteFingerprint(candidate);
      idempotencyRef.current = idempotencyKey(idempotencyRef.current, fingerprint);
      const payload = { ...candidate, idempotencyKey: idempotencyRef.current.key };
      const response = await createKitQuote(payload);
      notifyQuoteCreated(response);
      navigate(`/orcamentos/${response.quoteId}${freightQuerySuffix(freightQuote)}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro desconhecido';
      toast.error(`Erro ao criar orçamento: ${message}`);
    } finally {
      setIsCreatingQuote(false);
    }
  };

  return { handleAddToQuote, isCreatingQuote };
}
