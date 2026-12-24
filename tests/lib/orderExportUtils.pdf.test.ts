/**
 * VAR-180 regression: exportToPDF must actually build and save a PDF
 * (jsPDF + autoTable), not just show a success toast.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  save: vi.fn(),
  text: vi.fn(),
  setFontSize: vi.fn(),
  autoTable: vi.fn(),
}));

vi.mock("jspdf", () => ({
  jsPDF: class {
    save = mocks.save;
    text = mocks.text;
    setFontSize = mocks.setFontSize;
  },
}));
vi.mock("jspdf-autotable", () => ({ default: mocks.autoTable }));
vi.mock("sonner", () => ({
  toast: { info: vi.fn(), success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn() } }));

import { exportToPDF } from "@/utils/orderExportUtils";

describe("exportToPDF (VAR-180)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("gera e salva o PDF de orçamentos com as colunas de venda", async () => {
    await exportToPDF(
      [
        {
          quote_number: "ORC-1",
          client_company: "ACME",
          seller_name: "Ana",
          status: "aprovado",
          total: 1500.5,
          created_at: "2026-12-15T10:00:00.000Z",
        },
      ],
      "orcamentos"
    );

    expect(mocks.autoTable).toHaveBeenCalledTimes(1);
    const [, options] = mocks.autoTable.mock.calls[0];
    expect(options.head).toEqual([["Número", "Cliente", "Vendedor", "Status", "Valor Total", "Data"]]);
    expect(options.body[0][0]).toBe("ORC-1");
    expect(options.body[0][1]).toBe("ACME");
    expect(options.body[0][4]).toBe("1.500,50");
    expect(mocks.save).toHaveBeenCalledWith(expect.stringMatching(/^orcamentos_\d+\.pdf$/));
  });

  it("gera o PDF de itens de pedido com quantidade, preço unitário e total", async () => {
    await exportToPDF(
      [{ product_name: "Caneca", product_sku: "SKU-9", quantity: 3, unit_price: 12.5 }],
      "pedido_123"
    );

    const [, options] = mocks.autoTable.mock.calls[0];
    expect(options.head).toEqual([["Produto", "SKU", "Qtd.", "Preço unit.", "Total"]]);
    expect(options.body[0]).toEqual(["Caneca", "SKU-9", "3,00", "12,50", "37,50"]);
  });

  it("não gera arquivo quando não há dados", async () => {
    await exportToPDF([], "orcamentos");
    expect(mocks.autoTable).not.toHaveBeenCalled();
    expect(mocks.save).not.toHaveBeenCalled();
  });
});
