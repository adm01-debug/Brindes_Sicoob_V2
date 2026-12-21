import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "../render-helpers";
import { QuoteDiscountApprovalActions, useCanRespondDiscountApproval } from "@/components/quotes/QuoteDiscountApprovalActions";
import type { DiscountApprovalRequest } from "@/hooks/useDiscountApproval";

const mockRespondToApproval = vi.fn();
const mockRbac = { isSupervisorOrAbove: false };

vi.mock("@/hooks/useDiscountApproval", () => ({
  useDiscountApproval: () => ({ respondToApproval: mockRespondToApproval }),
}));

vi.mock("@/hooks/useRBAC", () => ({
  useRBAC: () => mockRbac,
}));

const request: DiscountApprovalRequest = {
  id: "req-1",
  quote_id: "quote-1",
  seller_id: "seller-1",
  requested_discount_percent: 18,
  max_allowed_percent: 10,
  status: "pending",
  admin_id: null,
  admin_notes: null,
  seller_notes: null,
  responded_at: null,
  created_at: "2026-12-18T00:00:00Z",
  updated_at: "2026-12-18T00:00:00Z",
};

function Gate() {
  return <span data-testid="gate">{String(useCanRespondDiscountApproval())}</span>;
}

describe("QuoteDiscountApprovalActions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRespondToApproval.mockResolvedValue(true);
    mockRbac.isSupervisorOrAbove = false;
  });

  it("libera a acao para quem tem alcada e nega para quem nao tem", () => {
    const { unmount } = renderWithProviders(<Gate />);
    expect(screen.getByTestId("gate").textContent).toBe("false");
    unmount();
    mockRbac.isSupervisorOrAbove = true;
    renderWithProviders(<Gate />);
    expect(screen.getByTestId("gate").textContent).toBe("true");
  });

  it("aprova o desconto pela propria tela do orcamento", async () => {
    const onResponded = vi.fn();
    renderWithProviders(<QuoteDiscountApprovalActions request={request} onResponded={onResponded} />);

    fireEvent.click(screen.getByTestId("discount-approve"));

    await waitFor(() => expect(mockRespondToApproval).toHaveBeenCalledWith("req-1", true));
    await waitFor(() => expect(onResponded).toHaveBeenCalledTimes(1));
  });

  it("exige motivo para reprovar e envia o motivo digitado", async () => {
    const onResponded = vi.fn();
    renderWithProviders(<QuoteDiscountApprovalActions request={request} onResponded={onResponded} />);

    fireEvent.click(screen.getByTestId("discount-reject"));
    const confirm = await screen.findByTestId("discount-reject-confirm");
    expect((confirm as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(screen.getByLabelText(/motivo da reprovacao/i), { target: { value: "Margem abaixo do piso" } });
    fireEvent.click(screen.getByTestId("discount-reject-confirm"));

    await waitFor(() => expect(mockRespondToApproval).toHaveBeenCalledWith("req-1", false, "Margem abaixo do piso"));
    await waitFor(() => expect(onResponded).toHaveBeenCalledTimes(1));
  });

  it("nao avisa a tela quando a RPC recusa a decisao", async () => {
    mockRespondToApproval.mockResolvedValue(false);
    const onResponded = vi.fn();
    renderWithProviders(<QuoteDiscountApprovalActions request={request} onResponded={onResponded} />);

    fireEvent.click(screen.getByTestId("discount-approve"));

    await waitFor(() => expect(mockRespondToApproval).toHaveBeenCalled());
    expect(onResponded).not.toHaveBeenCalled();
  });
});
