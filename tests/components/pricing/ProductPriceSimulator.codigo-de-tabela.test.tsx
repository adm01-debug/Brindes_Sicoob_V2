/**
 * FE-087: a aba "Por Produto" casa a tabela de preço por cores + tamanho
 * (`CustomizationOptions.tsx:96` → `onTableCodeChange`) e guarda o `tableCode`
 * na gravação. Ele precisa viajar no `simulationData`, senão o orçamento
 * gerado não registra com qual tabela o preço foi feito — `useQuoteInitialization`
 * lê `pricing.budgetCode` para escrever a nota da gravação.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithProviders } from "../render-helpers";
import React from "react";

vi.mock("@/lib/external-db", () => ({
  invokeExternalDb: vi.fn().mockResolvedValue({ data: [], error: null }),
}));

const navegou = vi.hoisted(() => vi.fn());
vi.mock("react-router-dom", async () => {
  const real = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...real, useNavigate: () => navegou };
});

const PRODUTO = {
  id: "produto-teste",
  name: "Caneca Personalizada",
  sku: "SKU-1",
  price: 12.5,
  priceAvailable: true,
  images: [],
};

const TECNICA = {
  id: "tecnica-1",
  techniqueCode: "SERI",
  techniqueName: "Serigrafia",
  componentName: "Corpo",
  locationName: "Frente",
  maxColors: 4,
};

vi.mock("@/components/pricing/simulator/ProductSearch", () => ({
  ProductSearch: ({ onSelect }: { onSelect: (produto: unknown) => void }) => (
    <button type="button" onClick={() => onSelect(PRODUTO)}>Escolher produto de teste</button>
  ),
}));

vi.mock("@/components/pricing/simulator/TechniqueSelector", () => ({
  TechniqueSelector: ({ onSelect }: { onSelect: (tecnica: unknown) => void }) => (
    <button type="button" onClick={() => onSelect(TECNICA)}>Escolher técnica de teste</button>
  ),
}));

// O dublê entrega o código de tabela do mesmo jeito que o real: por efeito,
// assim que cores e tamanho estão definidos.
vi.mock("@/components/pricing/simulator/CustomizationOptions", () => ({
  CustomizationOptions: ({ onTableCodeChange }: { onTableCodeChange?: (codigo: string | null) => void }) => {
    React.useEffect(() => { onTableCodeChange?.("SERI-02"); }, [onTableCodeChange]);
    return <div>opções de teste</div>;
  },
}));

vi.mock("@/components/pricing/simulator/MultiEngravingResult", () => ({
  MultiEngravingResult: () => <div>resultado de teste</div>,
}));

/** Personalizações do último `navigate` para a tela de novo orçamento. */
function personalizacoesEnviadas() {
  const chamadas = navegou.mock.calls as Array<[string, { state?: { simulationData?: { personalizations?: unknown[] } } }]>;
  const ultima = chamadas[chamadas.length - 1];
  return ultima?.[1]?.state?.simulationData?.personalizations;
}

async function simularAteOOrcamento() {
  const mod = await import("@/components/pricing/ProductPriceSimulator");
  const Component = mod.default;
  renderWithProviders(<Component />);
  fireEvent.click(screen.getByRole("button", { name: "Escolher produto de teste" }));
  // Lista vazia → "Adicionar Gravação" abre o modo de adição; o botão de
  // confirmar, dentro dele, tem o mesmo rótulo.
  fireEvent.click(await screen.findByRole("button", { name: /Adicionar Gravação/ }));
  fireEvent.click(await screen.findByRole("button", { name: "Escolher técnica de teste" }));
  fireEvent.click(await screen.findByRole("button", { name: /Adicionar Gravação/ }));
  fireEvent.click(await screen.findByRole("button", { name: /Criar Orçamento a partir desta Simulação/ }));
}

describe("ProductPriceSimulator — código da tabela no orçamento", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("leva o código da tabela de preço no simulationData", async () => {
    await simularAteOOrcamento();

    expect(personalizacoesEnviadas()).toEqual([
      expect.objectContaining({
        technique: { id: "tecnica-1", name: "Serigrafia" },
        pricing: { budgetCode: "SERI-02" },
      }),
    ]);
  });

  it("não inventa o bloco de preço quando a tela não casou tabela nenhuma", async () => {
    // Combinação sem tabela correspondente: o real chama `onTableCodeChange(null)`.
    const opcoes = await import("@/components/pricing/simulator/CustomizationOptions");
    vi.spyOn(opcoes, "CustomizationOptions").mockImplementation(
      ({ onTableCodeChange }: { onTableCodeChange?: (codigo: string | null) => void }) => {
        React.useEffect(() => { onTableCodeChange?.(null); }, [onTableCodeChange]);
        return <div>opções de teste</div>;
      },
    );

    await simularAteOOrcamento();

    const enviadas = personalizacoesEnviadas() as Array<Record<string, unknown>>;
    expect(enviadas).toHaveLength(1);
    expect(enviadas[0]).not.toHaveProperty("pricing");
  });
});
