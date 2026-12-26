import { describe, expect, it } from "vitest";
import {
  distributionTemplateRows,
  parseDistributionCsv,
  previewDistributionImport,
  previewToDestinations,
  rowsToDestinationPayload,
  type DistributionPreviewBalance,
  type DistributionPreviewPa,
} from "@/lib/sicoob/orderDistribution";

const ITENS = [
  { order_item_id: "item-1", product_name: "Caneta Sicoob" },
  { order_item_id: "item-2", product_name: "Moletom" },
];

const PAS: DistributionPreviewPa[] = [
  { id: "pa-1", codigo: "PA001", nome: "Agência Centro" },
  { id: "pa-2", codigo: "PA002", nome: "Agência Sul" },
];

const SALDO: DistributionPreviewBalance[] = [
  { order_item_id: "item-1", product_name: "Caneta Sicoob", quantity: 100, distributed: 0 },
  { order_item_id: "item-2", product_name: "Moletom", quantity: 10, distributed: 0 },
];

function preview(csv: string, overrides: Partial<Parameters<typeof previewDistributionImport>[0]> = {}) {
  return previewDistributionImport({
    parsed: parseDistributionCsv(csv, ITENS),
    pas: PAS,
    balance: SALDO,
    agora: new Date("2026-12-24T12:00:00Z"),
    ...overrides,
  });
}

describe("SIC-132 - previsão da importação de distribuição", () => {
  it("aprova linhas cujo PA existe e cuja data não passou", () => {
    const resultado = preview("PA001;Caneta Sicoob;60;2027-03-01;manhã");

    expect(resultado.okCount).toBe(1);
    expect(resultado.erroCount).toBe(0);
    expect(resultado.rows[0]).toMatchObject({ pa_id: "pa-1", pa_nome: "Agência Centro", status: "ok" });
  });

  it("casa o código do PA sem diferenciar maiúsculas e espaços", () => {
    const resultado = preview("  pa002 ;Caneta Sicoob;10");

    expect(resultado.rows[0]?.pa_id).toBe("pa-2");
    expect(resultado.rows[0]?.status).toBe("ok");
  });

  it("reprova PA inexistente na cooperativa sem descartar a linha em silêncio", () => {
    const resultado = preview("PA999;Caneta Sicoob;10");

    expect(resultado.okCount).toBe(0);
    expect(resultado.erroCount).toBe(1);
    expect(resultado.rows[0]?.problemas).toEqual([expect.stringContaining("PA999")]);
    expect(resultado.rows[0]?.pa_id).toBeNull();
  });

  it("reprova data necessária no passado", () => {
    const resultado = preview("PA001;Caneta Sicoob;10;2026-01-05");

    expect(resultado.rows[0]?.status).toBe("erro");
    expect(resultado.rows[0]?.problemas).toEqual([expect.stringContaining("já passou")]);
  });

  it("aceita data igual a hoje", () => {
    const resultado = preview("PA001;Caneta Sicoob;10;2026-12-24");

    expect(resultado.rows[0]?.status).toBe("ok");
  });

  it("soma só as linhas válidas ao conferir o saldo", () => {
    // 60 válidas + 90 com PA inexistente: o item tem 100, então não estoura.
    const resultado = preview(["PA001;Caneta Sicoob;60", "PA999;Caneta Sicoob;90"].join("\n"));

    const caneta = resultado.saldoPorItem.find(item => item.order_item_id === "item-1");
    expect(caneta?.saldo).toBe(40);
    expect(resultado.temExcesso).toBe(false);
  });

  it("acusa excesso quando as linhas válidas passam do total do item", () => {
    const resultado = preview(["PA001;Moletom;8", "PA002;Moletom;5"].join("\n"));

    const moletom = resultado.saldoPorItem.find(item => item.order_item_id === "item-2");
    expect(moletom?.saldo).toBe(-3);
    expect(moletom?.excedido).toBe(true);
    expect(resultado.temExcesso).toBe(true);
  });

  it("considera o que já estava distribuído antes da importação", () => {
    const resultado = preview("PA001;Moletom;5", {
      balance: [{ order_item_id: "item-2", product_name: "Moletom", quantity: 10, distributed: 8 }],
    });

    expect(resultado.saldoPorItem[0]?.saldo).toBe(-3);
    expect(resultado.temExcesso).toBe(true);
  });

  it("preserva os erros de texto do parser na prévia", () => {
    const resultado = preview("PA001;Produto Inexistente;10");

    expect(resultado.descartadas).toHaveLength(1);
    expect(resultado.descartadas[0]).toContain("não encontrado");
  });

  it("numera a linha como a planilha mostra (cabeçalho = 1)", () => {
    const resultado = preview("PA001;Caneta Sicoob;1");
    expect(resultado.rows[0]?.line).toBe(2);
  });

  it("modelo traz cabeçalho e usa o primeiro item real do pedido", () => {
    const [cabecalho, exemplo] = distributionTemplateRows(ITENS);

    expect(cabecalho).toEqual(["codigo_pa", "produto", "quantidade", "data_necessaria", "restricoes"]);
    expect(exemplo?.[1]).toBe("Caneta Sicoob");
  });

  it("modelo de pedido vazio não inventa produto", () => {
    const [, exemplo] = distributionTemplateRows([]);
    expect(exemplo?.[1]).toContain("Nome exato");
  });
});

function preverCSV(csv: string) {
  return previewDistributionImport({
    parsed: parseDistributionCsv(csv, ITENS),
    pas: PAS,
    balance: SALDO,
    agora: new Date("2026-12-24T12:00:00Z"),
  });
}

describe("previewToDestinations", () => {
  it("linha com PA inexistente não vira destino", () => {
    const resultado = preverCSV(["PA001;Caneta Sicoob;10;2027-01-10;", "PA999;Caneta Sicoob;10;2027-01-10;"].join("\n"));
    const destinos = previewToDestinations(resultado);
    expect(destinos).toHaveLength(1);
    expect(destinos[0]).toMatchObject({ pa_id: "pa-1", quantity: 10 });
  });

  it("campos opcionais ausentes viram string vazia", () => {
    const [destino] = previewToDestinations(preverCSV("PA001;Caneta Sicoob;10;;"));
    expect(destino.required_date).toBe("");
    expect(destino.restrictions).toBe("");
  });
});

describe("rowsToDestinationPayload", () => {
  const base = { key: "k1", order_item_id: "item-1", pa_id: "pa-1", quantity: 10, required_date: "2027-01-10", restrictions: "  manhã  " };

  it("não envia rascunho abandonado", () => {
    const linhas = [
      base,
      { ...base, key: "k2", pa_id: "" },
      { ...base, key: "k3", order_item_id: "" },
      { ...base, key: "k4", pa_id: "pa-2", quantity: 0 },
    ];
    expect(rowsToDestinationPayload(linhas, PAS)).toHaveLength(1);
  });

  it("congela o endereço do PA e limpa espaços da restrição", () => {
    const [destino] = rowsToDestinationPayload([base], [
      { id: "pa-1", codigo: "PA001", nome: "Agência Centro", endereco: "Rua 1", cidade: "Fortaleza", uf: "CE" },
    ]);
    expect(destino.destination_name).toBe("Agência Centro");
    expect(destino.address_snapshot).toEqual({ codigo: "PA001", endereco: "Rua 1", cidade: "Fortaleza", uf: "CE" });
    expect(destino.restrictions).toBe("manhã");
  });

  it("PA fora da lista mantém a linha com nome de fallback", () => {
    const [destino] = rowsToDestinationPayload([base], []);
    expect(destino.destination_name).toBe("Destino sem nome");
    expect(destino.address_snapshot).toEqual({});
  });
});
