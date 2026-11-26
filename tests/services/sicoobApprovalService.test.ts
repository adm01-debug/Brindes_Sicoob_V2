import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  rpc: vi.fn(),
  from: vi.fn(),
  insert: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: mocks.getUser },
    rpc: mocks.rpc,
    from: mocks.from,
  },
}));

import { sicoobApprovalService } from "@/services/sicoob/approvalService";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: { id: "gestor-1" } } });
  mocks.rpc.mockResolvedValue({ data: null, error: null });
  mocks.from.mockReturnValue({ insert: mocks.insert });
  mocks.insert.mockResolvedValue({ error: null });
});

describe("sicoobApprovalService.rejectOrderWithoutApproval", () => {
  it("registra a rejeição sem solicitação pela RPC auditável", async () => {
    await sicoobApprovalService.rejectOrderWithoutApproval(
      "pedido-1",
      "waiting_approval",
      "Especificação comercial não atende ao pedido local",
    );

    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("reject_sicoob_order_without_approval", {
      p_order_id: "pedido-1",
      p_expected_status: "waiting_approval",
      p_reason: "Especificação comercial não atende ao pedido local",
    });
    expect(mocks.getUser).not.toHaveBeenCalled();
  });
});

describe("sicoobApprovalService.createLimitIncreaseRequest", () => {
  it("grava o solicitante e o limite atual junto do pedido", async () => {
    await sicoobApprovalService.createLimitIncreaseRequest(
      "pa-1",
      80000,
      "Demanda extra de dezembro",
      50000,
    );

    expect(mocks.from).toHaveBeenCalledWith("limit_increase_requests");
    expect(mocks.insert).toHaveBeenCalledExactlyOnceWith({
      pa_id: "pa-1",
      requested_by: "gestor-1",
      current_limit: 50000,
      requested_limit: 80000,
      reason: "Demanda extra de dezembro",
      status: "pending",
    });
  });

  it("recusa o pedido sem usuário autenticado", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    await expect(
      sicoobApprovalService.createLimitIncreaseRequest("pa-1", 80000, "Demanda extra"),
    ).rejects.toThrow("Usuário não autenticado");
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});

describe("sicoobApprovalService.decideLimitIncreaseRequest", () => {
  it("aprova via RPC de decisão", async () => {
    await sicoobApprovalService.approveLimitIncreaseRequest("req-1");

    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("decide_limit_increase_request", {
      p_request_id: "req-1",
      p_approve: true,
    });
  });

  it("recusa via RPC de decisão com o motivo informado", async () => {
    await sicoobApprovalService.rejectLimitIncreaseRequest("req-1", "Verba comprometida");

    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("decide_limit_increase_request", {
      p_request_id: "req-1",
      p_approve: false,
      p_reason: "Verba comprometida",
    });
  });
});
