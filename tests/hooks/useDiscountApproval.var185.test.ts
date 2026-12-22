/**
 * VAR-185 — getApprovalStatus nao pode transformar falha de leitura em
 * "sem solicitacao". Antes devolvia null em qualquer erro (inclusive RLS),
 * e o banner do orcamento mentia sobre o estado.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";

const resposta = { data: null as unknown, error: null as unknown };

const cadeia: Record<string, unknown> = {};
for (const metodo of ["select", "eq", "order", "limit"]) {
  cadeia[metodo] = vi.fn(() => cadeia);
}
cadeia.maybeSingle = vi.fn(() => Promise.resolve(resposta));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: vi.fn(() => cadeia) },
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { id: "gestor-001" }, isAdmin: true }),
}));

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn(),
  }),
}));

vi.mock("@/lib/security/rls-denial-logger", () => ({
  logRlsDenial: vi.fn(() => Promise.resolve()),
}));

import { useDiscountApproval } from "@/hooks/useDiscountApproval";
import { logRlsDenial } from "@/lib/security/rls-denial-logger";

describe("useDiscountApproval.getApprovalStatus (VAR-185)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resposta.data = null;
    resposta.error = null;
  });

  it("devolve null quando nao existe solicitacao", async () => {
    const { result } = renderHook(() => useDiscountApproval());
    await expect(result.current.getApprovalStatus("quote-1")).resolves.toBeNull();
  });

  it("devolve a solicitacao quando a leitura funciona", async () => {
    resposta.data = { id: "req-1", quote_id: "quote-1", status: "pending" };
    const { result } = renderHook(() => useDiscountApproval());
    await expect(result.current.getApprovalStatus("quote-1")).resolves.toMatchObject({
      id: "req-1",
    });
  });

  it("rejeita quando a leitura falha, em vez de fingir que nao ha solicitacao", async () => {
    resposta.error = { code: "42501", message: "row-level security policy" };
    const { result } = renderHook(() => useDiscountApproval());
    await expect(result.current.getApprovalStatus("quote-1")).rejects.toThrow(
      /Não foi possível ler a solicitação/,
    );
    await waitFor(() => expect(logRlsDenial).toHaveBeenCalled());
  });
});