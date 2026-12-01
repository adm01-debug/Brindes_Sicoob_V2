/**
 * ADM-34 — o resumo executivo e o PPTX saem do portal.
 *
 * O texto é colado em WhatsApp, e-mail ou CRM e o PPTX vai para reunião
 * comercial. Com o cliente de demonstração, LTV, ticket e Health Score vêm de
 * `MOCK_CLIENT_STATS`, e nada no arquivo dizia isso: o número inventado
 * circulava como se fosse do cliente.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../render-helpers";

const mocks = vi.hoisted(() => ({
  hooks: {} as Record<string, unknown>,
  generateBIPptx: vi.fn(),
  writeText: vi.fn(),
}));

vi.mock("@/hooks/bi/useClientHealthScore", () => ({ useClientHealthScore: () => mocks.hooks.health }));
vi.mock("@/hooks/bi/useClientBI", () => ({ useClientBI: () => mocks.hooks.bi }));
vi.mock("@/hooks/bi/useClientAffinity", () => ({ useClientAffinity: () => mocks.hooks.affinity }));
vi.mock("@/hooks/bi/useIndustryTrends", () => ({ useIndustryTrends: () => mocks.hooks.trends }));
vi.mock("@/hooks/bi/useClientSeasonality", () => ({ useClientSeasonality: () => mocks.hooks.seas }));
vi.mock("@/hooks/bi/useClientVsIndustry", () => ({ useClientVsIndustry: () => mocks.hooks.vs }));
vi.mock("@/hooks/bi/useClientCategoryAffinity", () => ({ useClientCategoryAffinity: () => mocks.hooks.catAffinity }));
vi.mock("@/hooks/bi/useIndustryCategoryTrends", () => ({ useIndustryCategoryTrends: () => mocks.hooks.catIndustry }));
vi.mock("@/lib/bi/pptxGenerator", () => ({ generateBIPptx: mocks.generateBIPptx }));
vi.mock("@/lib/bi/executive-summary", () => ({ buildCategorySection: vi.fn(() => "") }));

import { ExecutiveSummaryButton } from "@/components/bi/ExecutiveSummaryButton";

function makeHooks(biOverrides: Record<string, unknown> = {}) {
  const retry = vi.fn(async () => undefined);
  mocks.hooks = {
    health: { isLoading: false, isMock: Boolean(biOverrides.isMock), unavailableReason: null, tier: "healthy", score: 82, crossZoneInsight: "Cliente estável", shareOfWalletPct: 20, potentialUntappedBRL: 1000, windowLabel: "Sem janela", nextActionLabel: "Manter cadência", nextActionDetail: "Acompanhar", scriptHint: "Olá", refetch: retry },
    bi: { isLoading: false, isUnavailable: false, isMock: false, hasData: true, ltv: 48750, ordersCount: 15, avgTicket: 3250, daysSinceLastOrder: 22, refetch: retry, ...biOverrides },
    affinity: { isLoading: false, isError: false, data: { categories: [{ category: "Canetas" }] }, refetch: retry },
    trends: { isLoading: false, isError: false, data: { trends: [{ productName: "Caneta" }] }, refetch: retry },
    seas: { isLoading: false, isError: false, industryError: null, insight: "Pico confirmado", refetch: retry },
    vs: { isLoading: false, isError: false, refetch: retry, metrics: [] },
    catAffinity: { isLoading: false, isError: false, categories: [], refetch: retry },
    catIndustry: { isLoading: false, isError: false, categories: [], refetch: retry },
  };
}

async function abrirMenu() {
  renderWithProviders(<ExecutiveSummaryButton clientId="cliente-1" clientName="Cooperativa" ramoAtividade="Crédito" />);
  const user = userEvent.setup();
  // userEvent.setup() instala o próprio stub de navigator.clipboard; o nosso só
  // sobrevive se entrar depois dele.
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: mocks.writeText },
    configurable: true,
  });
  await user.click(screen.getByRole("button"));
  return user;
}

describe("origem do dado no resumo executivo", () => {
  beforeEach(() => {
    mocks.generateBIPptx.mockReset().mockResolvedValue(undefined);
    mocks.writeText.mockReset().mockResolvedValue(undefined);
    makeHooks();
  });

  it("histórico real: sem selo e sem aviso no texto copiado", async () => {
    const user = await abrirMenu();
    expect(screen.queryByTestId("bi-data-source-badge")).toBeNull();

    await user.click(screen.getByRole("menuitem", { name: /Copiar para WhatsApp/i }));
    await waitFor(() => expect(mocks.writeText).toHaveBeenCalledTimes(1));
    const texto = mocks.writeText.mock.calls[0]?.[0] as string;
    expect(texto).toMatch(/Resumo executivo — Cooperativa/);
    expect(texto).not.toMatch(/DEMONSTRAÇÃO/i);
  });

  it("histórico simulado: o menu anuncia e o texto copiado começa com o aviso", async () => {
    makeHooks({ isMock: true });
    const user = await abrirMenu();
    expect(screen.getByTestId("bi-data-source-badge").dataset.source).toBe("simulado");

    await user.click(screen.getByRole("menuitem", { name: /Copiar para WhatsApp/i }));
    await waitFor(() => expect(mocks.writeText).toHaveBeenCalledTimes(1));
    const texto = mocks.writeText.mock.calls[0]?.[0] as string;
    expect(texto.split("\n")[0]).toMatch(/DADOS DE DEMONSTRAÇÃO/i);
    expect(texto).toMatch(/não enviar ao cliente/i);
  });

  it("histórico simulado: o PPTX é gerado com a origem no payload", async () => {
    makeHooks({ isMock: true });
    const user = await abrirMenu();
    await user.click(screen.getByRole("menuitem", { name: /Exportar PPTX/i }));
    await waitFor(() => expect(mocks.generateBIPptx).toHaveBeenCalledTimes(1));
    const payload = mocks.generateBIPptx.mock.calls[0]?.[0] as { bi: { isMock: boolean } };
    expect(payload.bi.isMock).toBe(true);
  });
});
