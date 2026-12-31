/**
 * PLB-18: o painel lista versoes de arte do item, mostra o aviso quando a
 * especificacao tecnica mudou desde o envio, e so oferece aprovar/rejeitar
 * para versoes que ainda nao foram aprovadas.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const hook = vi.hoisted(() => ({
  versions: [] as unknown[],
  isLoading: false,
  isUploading: false,
  isReviewing: false,
  upload: vi.fn(),
  review: vi.fn(),
  diffFor: vi.fn().mockReturnValue([]),
}));

vi.mock("@/hooks/quotes/useQuoteItemArtVersions", () => ({
  useQuoteItemArtVersions: () => hook,
}));

vi.mock("@/services/quoteItemArtVersionService", () => ({
  getArtVersionDownloadUrl: vi.fn().mockResolvedValue("https://x/signed"),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { QuoteItemArtVersionsPanel } from "@/components/quotes/QuoteItemArtVersionsPanel";

beforeEach(() => {
  vi.clearAllMocks();
  hook.versions = [];
  hook.isLoading = false;
  hook.isUploading = false;
  hook.isReviewing = false;
  hook.diffFor.mockReturnValue([]);
});

describe("QuoteItemArtVersionsPanel", () => {
  it("mostra mensagem vazia quando o item nao tem versao de arte", () => {
    render(<QuoteItemArtVersionsPanel quoteItemId="item-1" />);
    expect(screen.getByText(/nenhuma versão de arte enviada/i)).toBeInTheDocument();
  });

  it("envia o arquivo selecionado via upload do hook", async () => {
    hook.upload.mockResolvedValue(undefined);
    const { container } = render(<QuoteItemArtVersionsPanel quoteItemId="item-1" />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(["x"], "arte.ai");
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(hook.upload).toHaveBeenCalledWith(file));
  });

  it("lista versoes com badge de status e oferece revisao para quem ainda nao foi aprovado", () => {
    hook.versions = [
      { id: "v1", version_number: 1, original_name: "logo-v1.ai", status: "pending_review", file_path: "p/v1.ai" },
      { id: "v2", version_number: 2, original_name: "logo-v2.ai", status: "approved", file_path: "p/v2.ai" },
    ];
    render(<QuoteItemArtVersionsPanel quoteItemId="item-1" />);

    expect(screen.getByText("logo-v1.ai")).toBeInTheDocument();
    expect(screen.getByText("logo-v2.ai")).toBeInTheDocument();
    expect(screen.getAllByText(/aprovar/i)).toHaveLength(1);
  });

  it("mostra o aviso de especificacao divergente quando o diff nao esta vazio", () => {
    hook.versions = [{ id: "v1", version_number: 1, original_name: "logo.ai", status: "pending_review", file_path: "p/v1.ai" }];
    hook.diffFor.mockReturnValue([{ field: "colors_count" }]);
    render(<QuoteItemArtVersionsPanel quoteItemId="item-1" />);
    expect(screen.getByText(/mudou desde esta versão/i)).toBeInTheDocument();
  });

  it("chama review do hook ao clicar em aprovar", async () => {
    hook.versions = [{ id: "v1", version_number: 1, original_name: "logo.ai", status: "pending_review", file_path: "p/v1.ai" }];
    hook.review.mockResolvedValue(undefined);
    render(<QuoteItemArtVersionsPanel quoteItemId="item-1" />);
    fireEvent.click(screen.getByRole("button", { name: /^aprovar$/i }));
    await waitFor(() => expect(hook.review).toHaveBeenCalledWith("v1", "approved"));
  });

  it("mostra o motivo da invalidacao e nao oferece aprovar", () => {
    hook.versions = [{
      id: "v1", version_number: 1, original_name: "logo.ai", status: "invalidated", file_path: "p/v1.ai",
      invalidation_reason: "Item alterado: quantidade de 10 para 50.",
    }];
    hook.diffFor.mockReturnValue([{ field: "colors_count" }]);
    render(<QuoteItemArtVersionsPanel quoteItemId="item-1" />);
    expect(screen.getByText("Aprovação invalidada")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("quantidade de 10 para 50");
    expect(screen.queryByRole("button", { name: /^aprovar$/i })).not.toBeInTheDocument();
  });

  it("versao rejeitada antes da mudanca do item nao volta a ser aprovavel", () => {
    hook.versions = [{
      id: "v1", version_number: 1, original_name: "logo.ai", status: "rejected", file_path: "p/v1.ai",
      invalidation_reason: "Item alterado: quantidade de 10 para 500.",
    }];
    render(<QuoteItemArtVersionsPanel quoteItemId="item-1" />);
    expect(screen.getByText("Rejeitada")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("quantidade de 10 para 500");
    expect(screen.queryByRole("button", { name: /^aprovar$/i })).not.toBeInTheDocument();
  });
});
