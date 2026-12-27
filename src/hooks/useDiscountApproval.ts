/**
 * useDiscountApproval — Gerencia solicitações de aprovação de desconto
 */
import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { logRlsDenial } from "@/lib/security/rls-denial-logger";
import { mensagemDeConflitoDeVersao } from "@/lib/conflict-version-error";
import type { PostgrestError } from "@supabase/supabase-js";

export interface DiscountApprovalRequest {
  id: string;
  quote_id: string;
  seller_id: string;
  requested_discount_percent: number;
  max_allowed_percent: number;
  status: "pending" | "approved" | "rejected";
  admin_id: string | null;
  admin_notes: string | null;
  seller_notes: string | null;
  responded_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DiscountApprovalWithQuote extends DiscountApprovalRequest {
  quote?: {
    quote_number: string;
    client_name: string | null;
    client_company: string | null;
    total: number;
    subtotal: number;
  };
  seller?: {
    full_name: string | null;
    email: string | null;
  };
}

interface ApprovalRpcRow {
  request_id: string;
}

interface DecisionRpcRow {
  request_id: string;
}

async function requireApprovalRow(
  result: ApprovalRpcRow[] | null,
  error: PostgrestError | null,
  quoteId: string,
  ...request: [userId: string, requestedPercent: number]
) {
  const [userId, requestedPercent] = request;
  if (error) {
    await logRlsDenial(error, {
      table: "discount_approval_requests", op: "INSERT",
      endpoint: "useDiscountApproval.requestApproval",
      targetId: quoteId,
      targetSellerId: userId,
      policyHint: "request_discount_approval_atomic",
      querySummary: `requestedPct=${requestedPercent}`,
    });
  }
  if (error || result?.length !== 1 || !result[0]) {
    throw error ?? new Error("A solicitação de desconto não foi confirmada.");
  }
  return result[0];
}

async function requireDecisionRow(
  result: DecisionRpcRow[] | null,
  error: PostgrestError | null,
  requestId: string,
  approved: boolean,
) {
  if (error) {
    await logRlsDenial(error, {
      table: "discount_approval_requests", op: "UPDATE",
      endpoint: "useDiscountApproval.respondToApproval",
      targetId: requestId,
      policyHint: "respond_discount_approval_atomic",
      querySummary: `decision=${approved ? "approved" : "rejected"}`,
    });
  }
  if (error || result?.length !== 1 || !result[0]) {
    throw error ?? new Error("A decisão de desconto não foi confirmada.");
  }
  return result[0];
}

export function useDiscountApproval() {
  const { user } = useAuth();
  const [pendingRequests, setPendingRequests] = useState<DiscountApprovalWithQuote[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // O núcleo da aprovação é uma RPC: pedido, status e histórico precisam
  // confirmar juntos. O aviso (e a trilha de markup) nascem na mesma transação,
  // pelo trigger notify_discount_approval_trigger (SIC-113).
  const requestApproval = useCallback(async (
    quoteId: string,
    requestedPercent: number,
    maxAllowedPercent: number,
    sellerNotes?: string
  ): Promise<boolean> => {
    if (!user) return false;
    try {
      const { data: quote, error: quoteError } = await supabase
        .from("quotes")
        .select("id, row_version")
        .eq("id", quoteId)
        .eq("seller_id", user.id)
        .single();
      if (quoteError) throw quoteError;

      const { data: result, error } = await supabase.rpc("request_discount_approval_atomic", {
        p_quote_id: quoteId,
        p_expected_quote_row_version: quote.row_version,
        p_requested_discount_percent: requestedPercent,
        p_seller_notes: sellerNotes || undefined,
      });
      await requireApprovalRow(result, error, quoteId, user.id, requestedPercent);

      toast.success("Solicitação de aprovação enviada ao admin!");
      return true;
    } catch (err) {
      console.error("Error requesting approval:", err);
      const conflito = mensagemDeConflitoDeVersao(err);
      if (conflito) {
        toast.error(conflito, { description: "Recarregue o orçamento para trabalhar sobre a versão atual." });
      } else {
        toast.error("Erro ao solicitar aprovação");
      }
      return false;
    }
  }, [user]);

  const respondToApproval = useCallback(async (
    requestId: string,
    approved: boolean,
    adminNotes?: string
  ): Promise<boolean> => {
    if (!user) return false;
    try {
      const { data: request, error: requestError } = await supabase
        // rls-allow: decisão administrativa por UUID; a RPC valida papel, estado e concorrência.
        .from("discount_approval_requests")
        .select("id, quote_id")
        .eq("id", requestId)
        .single();
      if (requestError) throw requestError;
      const { data: quote, error: quoteError } = await supabase
        // rls-allow: lookup administrativo pré-RPC; a RLS e a RPC validam autorização.
        .from("quotes")
        .select("id, row_version")
        .eq("id", request.quote_id)
        .single();
      if (quoteError) throw quoteError;

      const { data: result, error } = await supabase.rpc("respond_discount_approval_atomic", {
        p_request_id: requestId,
        p_expected_quote_row_version: quote.row_version,
        p_approved: approved,
        p_admin_notes: adminNotes || undefined,
      });
      await requireDecisionRow(result, error, requestId, approved);

      toast.success(approved ? "Desconto aprovado!" : "Desconto rejeitado");
      return true;
    } catch (err) {
      console.error("Error responding to approval:", err);
      const conflito = mensagemDeConflitoDeVersao(err);
      if (conflito) {
        toast.error(conflito, { description: "Recarregue o orçamento para trabalhar sobre a versão atual." });
      } else {
        toast.error("Erro ao responder solicitação");
      }
      return false;
    }
  }, [user]);

  // Fetch pending requests (admin)
  const fetchPendingRequests = useCallback(async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        // rls-allow: fluxo de aprovação admin/seller; RLS filtra por papel
        .from("discount_approval_requests")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) {
        await logRlsDenial(error, {
          table: "discount_approval_requests", op: "SELECT",
          endpoint: "useDiscountApproval.fetchPendingRequests",
          policyHint: "dar_select_scope",
        });
        throw error;
      }
      const requests = (data || []) as DiscountApprovalRequest[];

      if (requests.length === 0) { setPendingRequests([]); return; }

      // Batch fetch quotes and sellers in parallel (no N+1)
      const quoteIds = [...new Set(requests.map(r => r.quote_id))];
      const sellerIds = [...new Set(requests.map(r => r.seller_id))];

      const [quotesRes, sellersRes] = await Promise.all([
        // rls-allow: fluxo de aprovação admin/seller; RLS filtra por papel
        supabase.from("quotes").select("id, quote_number, client_name, client_company, total, subtotal").in("id", quoteIds),
        supabase.from("profiles").select("user_id, full_name, email").in("user_id", sellerIds),
      ]);

      const quotesMap = new Map((quotesRes.data || []).map(q => [q.id, q]));
      const sellersMap = new Map((sellersRes.data || []).map(s => [s.user_id, s]));

      const enriched: DiscountApprovalWithQuote[] = requests.map(req => ({
        ...req,
        quote: quotesMap.get(req.quote_id) || undefined,
        seller: sellersMap.get(req.seller_id) || undefined,
      }));

      setPendingRequests(enriched);
    } catch (err) {
      console.error("Error fetching approval requests:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Get approval status for a specific quote. VAR-185: antes engolia qualquer
  // erro e devolvia null, entao falha de leitura (RLS/rede) virava "sem
  // solicitacao" e o banner mentia sobre o estado do orcamento.
  const getApprovalStatus = useCallback(async (quoteId: string): Promise<DiscountApprovalRequest | null> => {
    const { data, error } = await supabase
      // rls-allow: fluxo de aprovação admin/seller; RLS filtra por papel
      .from("discount_approval_requests")
      .select("*")
      .eq("quote_id", quoteId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) {
      await logRlsDenial(error, {
        table: "discount_approval_requests",
        op: "SELECT",
        endpoint: "useDiscountApproval.getApprovalStatus",
        targetId: quoteId,
      });
      throw new Error(
        `Não foi possível ler a solicitação de desconto deste orçamento (${error.code ?? "erro de leitura"}).`,
      );
    }
    return (data as DiscountApprovalRequest) || null;
  }, []);

  return {
    pendingRequests,
    isLoading,
    requestApproval,
    respondToApproval,
    fetchPendingRequests,
    getApprovalStatus,
  };
}
