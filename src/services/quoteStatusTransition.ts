import { supabase } from "@/integrations/supabase/client";
import type { Quote } from "@/hooks/quotes/quoteTypes";

type QuoteStatusTransition = {
  id: string;
  row_version: number;
  status: string;
};

type BulkStatusArgs = {
  p_quote_ids: string[];
  p_expected_row_versions: number[];
  p_status: string;
  p_notes?: string;
};

type ApproveWithPdfArgs = {
  p_quote_id: string;
  p_expected_quote_row_version: number;
  p_approved_pdf_url: string;
  p_notes?: string;
};

/**
 * PLA-T033 — a tela precisa olhar a versão, não só o servidor conferi-la.
 *
 * Antes, a versão era lida do banco e descartada: se outra pessoa salvasse o
 * orçamento entre a leitura e o clique, a RPC recusava e o usuário via um
 * "Erro ao..." genérico — sem saber que a tela mostrava algo velho.
 */
export type QuoteVersionConflict = {
  /** O que a tela mostrava quando o usuário agiu. */
  expectedVersion: number;
  /** O que está gravado agora. */
  currentVersion: number | null;
  message: string;
};

export class QuoteVersionConflictError extends Error implements QuoteVersionConflict {
  readonly code = "QUOTE_VERSION_CONFLICT";
  constructor(readonly expectedVersion: number, readonly currentVersion: number | null, readonly quoteId: string, message = "O orçamento mudou desde que você abriu esta tela.") {
    super(message);
    this.name = "QuoteVersionConflictError";
  }
}

export function isQuoteVersionConflict(error: unknown): error is QuoteVersionConflictError {
  return error instanceof QuoteVersionConflictError;
}

/** Compara versões antes de agir; devolve o conflito quando existe, senão null. */
export function detectVersionConflict(expectedVersion: number | null | undefined, currentVersion: number | null | undefined): QuoteVersionConflict | null {
  if (typeof expectedVersion !== "number" || typeof currentVersion !== "number") return null;
  if (expectedVersion === currentVersion) return null;
  return {
    expectedVersion,
    currentVersion,
    message: "O orçamento mudou desde que você abriu esta tela. Recarregue e compare antes de reaplicar.",
  };
}

/**
 * Executa uma transição individual pela mesma RPC usada em operações em lote.
 * A leitura da versão ocorre imediatamente antes da chamada; o banco continua
 * sendo a autoridade para escopo, transição e concorrência.
 *
 * `observedVersion` é a versão que a tela já tinha em mãos. Quando informada e
 * diferente da versão gravada, a chamada para aqui com `QuoteVersionConflictError`
 * em vez de aprovar silenciosamente o conteúdo de outra pessoa.
 */
export async function updateQuoteStatusAtomically(
  quoteId: string,
  status: Quote["status"],
  notes?: string,
  options: { observedVersion?: number | null } = {},
): Promise<QuoteStatusTransition> {
  const { data: quote, error: quoteError } = await supabase
    // rls-allow: lookup pré-RPC por UUID; a RLS filtra o escopo e a RPC revalida sob lock.
    .from("quotes")
    .select("id, row_version")
    .eq("id", quoteId)
    .single();
  if (quoteError) throw quoteError;

  const conflito = detectVersionConflict(options.observedVersion, quote.row_version);
  if (conflito) {
    throw new QuoteVersionConflictError(conflito.expectedVersion, conflito.currentVersion, quoteId);
  }

  const rpcArgs = {
    p_quote_ids: [quoteId],
    p_expected_row_versions: [quote.row_version],
    p_status: status,
    p_notes: notes ?? null,
  };
  // A função SQL aceita NULL, embora o tipo gerado represente o parâmetro opcional como string.
  const { data, error } = await supabase.rpc(
    "bulk_update_quote_status_atomic",
    rpcArgs as BulkStatusArgs,
  );
  if (error) throw error;
  if (!data || data.length !== 1) {
    throw new Error("A transição do orçamento não foi confirmada pelo banco.");
  }
  const transition = data[0];
  if (!transition) {
    throw new Error("A transição do orçamento não retornou uma linha confirmada.");
  }
  return transition;
}

export async function approveQuoteWithPdfAtomically(
  quoteId: string,
  approvedPdfUrl: string,
  notes?: string,
  options: { observedVersion?: number | null } = {},
): Promise<QuoteStatusTransition & { approved_pdf_url: string }> {
  const { data: quote, error: quoteError } = await supabase
    // rls-allow: lookup pré-RPC por UUID; a RLS filtra o escopo e a RPC revalida sob lock.
    .from("quotes")
    .select("id, row_version")
    .eq("id", quoteId)
    .single();
  if (quoteError) throw quoteError;

  const conflito = detectVersionConflict(options.observedVersion, quote.row_version);
  if (conflito) {
    throw new QuoteVersionConflictError(conflito.expectedVersion, conflito.currentVersion, quoteId);
  }

  const rpcArgs = {
    p_quote_id: quoteId,
    p_expected_quote_row_version: quote.row_version,
    p_approved_pdf_url: approvedPdfUrl,
    p_notes: notes ?? null,
  };
  // A função SQL aceita NULL, embora o tipo gerado represente o parâmetro opcional como string.
  const { data, error } = await supabase.rpc(
    "approve_quote_with_pdf_atomic",
    rpcArgs as ApproveWithPdfArgs,
  );
  if (error) throw error;
  const approved = data?.[0];
  if (!approved) {
    throw new Error("A aprovação com PDF não foi confirmada pelo banco.");
  }
  return approved;
}
