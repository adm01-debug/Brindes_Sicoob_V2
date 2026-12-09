import { supabase } from "@/integrations/supabase/client";

export interface BitrixSyncLog {
  id: string;
  status: string;
  started_at: string;
  completed_at: string | null;
  clients_synced: number;
  deals_synced: number;
  error_message: string | null;
}

export interface BitrixDealInput {
  id?: string;
  title?: string;
  value?: number;
  currency?: string;
  stage?: string;
  closeDate?: string;
  companyId?: string;
  /** Comentário livre do negócio (campo COMMENTS do Bitrix24). */
  comments?: string;
}

type BitrixAction =
  | "sync_full"
  | "get_sync_logs"
  | "create_deal"
  | "update_deal";

/**
 * EDG-10 — cliente da Edge Function `bitrix-sync`.
 * Toda decisão de autorização fica no servidor (`authorize` com role supervisor).
 */
export async function invokeBitrixSync<T>(action: BitrixAction, data?: Record<string, unknown>): Promise<T> {
  const { data: response, error } = await supabase.functions.invoke("bitrix-sync", {
    body: { action, data },
  });
  if (error) throw new Error(error.message || "Falha ao chamar a sincronização do Bitrix24.");
  if (response && typeof response === "object" && "error" in response) {
    throw new Error(String((response as { error: unknown }).error));
  }
  return response as T;
}

export function runFullBitrixSync() {
  return invokeBitrixSync<{ totalCompanies?: number; totalDeals?: number }>("sync_full");
}

export function fetchBitrixSyncLogs(limit = 10) {
  return invokeBitrixSync<{ logs: BitrixSyncLog[] }>("get_sync_logs", { limit });
}

export function createBitrixDeal(input: BitrixDealInput) {
  if (!input.title?.trim()) throw new Error("Informe o título do negócio.");
  return invokeBitrixSync<{ id: string; mirrored: boolean }>("create_deal", { ...input });
}

export function updateBitrixDeal(input: BitrixDealInput) {
  if (!input.id?.trim()) throw new Error("Informe o ID do negócio no Bitrix24.");
  return invokeBitrixSync<{ id: string; updated: boolean; mirrored: boolean }>("update_deal", { ...input });
}