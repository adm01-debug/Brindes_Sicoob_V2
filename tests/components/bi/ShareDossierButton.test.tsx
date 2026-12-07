/**
 * DOC-11: a edge `bi-share-dossier` assinava o token e `PublicDossierPage` sabia
 * lê-lo, mas nenhum código do front fazia o POST — o link nunca saía.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: mocks.invoke } },
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

import { ShareDossierButton } from "@/components/bi/ShareDossierButton";

const props = {
  clientId: "11111111-1111-4111-8111-111111111111",
  clientName: "Cooperativa Exemplo",
  ramoAtividade: "Agro",
};

describe("ShareDossierButton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("envia o POST com validade e mostra o link assinado", async () => {
    mocks.invoke.mockResolvedValue({
      data: { url: "https://app.exemplo/dossie/abc123", expiresAt: "2026-12-10T00:00:00.000Z" },
      error: null,
    });

    render(<ShareDossierButton {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /compartilhar dossi/i }));
    fireEvent.change(screen.getByLabelText(/validade/i), { target: { value: "30" } });
    fireEvent.click(screen.getByRole("button", { name: /gerar link/i }));

    await waitFor(() => {
      expect(screen.getByText("https://app.exemplo/dossie/abc123")).toBeTruthy();
    });
    expect(mocks.invoke).toHaveBeenCalledWith("bi-share-dossier", {
      body: { ...props, expiresInDays: 30 },
    });
  });

  it("nao mostra link quando o servidor recusa", async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: new Error("Internal server error") });

    render(<ShareDossierButton {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /compartilhar dossi/i }));
    fireEvent.click(screen.getByRole("button", { name: /gerar link/i }));

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
    expect(screen.queryByText(/dossie\/abc123/)).toBeNull();
  });

  it("explica a indisponibilidade quando o segredo nao esta configurado", async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: new Error("503 Service unavailable") });

    render(<ShareDossierButton {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /compartilhar dossi/i }));
    fireEvent.click(screen.getByRole("button", { name: /gerar link/i }));

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith(
        "Não foi possível gerar o link",
        expect.objectContaining({ description: expect.stringMatching(/desativado no servidor/i) }),
      );
    });
  });
});
