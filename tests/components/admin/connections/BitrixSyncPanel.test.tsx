import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const mocks = vi.hoisted(() => ({
  logs: vi.fn(),
  sync: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock("@/services/bitrixSyncService", () => ({
  fetchBitrixSyncLogs: mocks.logs,
  runFullBitrixSync: mocks.sync,
  createBitrixDeal: vi.fn(),
  updateBitrixDeal: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.error } }));

import { BitrixSyncPanel } from "@/components/admin/connections/BitrixSyncPanel";

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><BitrixSyncPanel /></QueryClientProvider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.logs.mockResolvedValue({ logs: [] });
});

describe("BitrixSyncPanel (EDG-10)", () => {
  it("mostra o estado vazio do histórico", async () => {
    renderPanel();
    await screen.findByText("Nenhuma sincronização executada até agora.");
  });

  it("informa as contagens reais devolvidas pela edge (totalCompanies/totalDeals)", async () => {
    mocks.sync.mockResolvedValue({ totalCompanies: 12, totalDeals: 34 });
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: /Sincronizar agora/ }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Sincronização concluída: 12 empresas, 34 negócios."));
  });

  it("abre o diálogo de novo negócio e o de atualização", async () => {
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: /Novo negócio/ }));
    await screen.findByText("Novo negócio no Bitrix24");
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByText("Novo negócio no Bitrix24")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: /Atualizar negócio/ }));
    await screen.findByText("Atualizar negócio no Bitrix24");
  });

  it("mostra erro quando o histórico não carrega", async () => {
    mocks.logs.mockRejectedValue(new Error("falhou"));
    renderPanel();
    await screen.findByText("Não foi possível carregar o histórico.");
  });
});
