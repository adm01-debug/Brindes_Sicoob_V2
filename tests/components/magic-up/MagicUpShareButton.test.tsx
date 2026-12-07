/**
 * Sem geração salva não existe token para compartilhar: o botão precisa ficar
 * bloqueado em vez de abrir um diálogo que não consegue criar o link.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listActiveShares: vi.fn(),
}));

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "u-1" } }) }));
vi.mock("@/services/magic-up/magicUpCollaborationService", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services/magic-up/magicUpCollaborationService")>();
  return { ...actual, listActiveShares: mocks.listActiveShares };
});
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { MagicUpShareButton } from "@/components/magic-up/MagicUpShareButton";

function montar(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("MagicUpShareButton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listActiveShares.mockResolvedValue([]);
  });

  it("fica desabilitado quando ainda não há geração", () => {
    montar(<MagicUpShareButton generationId={null} />);
    expect(screen.getByRole("button", { name: /Link público para o cliente/ })).toBeDisabled();
  });

  it("abre o diálogo e oferece gerar o link quando há geração", async () => {
    montar(<MagicUpShareButton generationId="gen-1" />);
    fireEvent.click(screen.getByRole("button", { name: /Link público para o cliente/ }));
    expect(await screen.findByText("Compartilhar imagem")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Gerar link público/ })).toBeTruthy();
  });
});
