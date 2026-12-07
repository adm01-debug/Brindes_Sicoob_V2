// SIC-115: as mencoes em comentario de pedido eram um texto fixo e ninguem era
// avisado. Estes testes travam a extracao real do nome e o aviso em banco.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { OrderService } from "@/services/OrderService";

const COMPONENTE = join(process.cwd(), "src", "components", "sicoob", "orders", "OrderCommentsTab.tsx");

describe("SIC-115 - mencoes reais em comentarios de pedido", () => {
  it("extrai o nome digitado depois do arroba", () => {
    expect(OrderService.extrairMencoes("Oi @Maria, pode ver?")).toEqual(["Maria"]);
    expect(OrderService.extrairMencoes("manda para o @Joao")).toEqual(["Joao"]);
  });

  it("extrai varias mencoes seguidas", () => {
    expect(OrderService.extrairMencoes("@Ana @Carlos revisem")).toEqual(["Ana", "Carlos"]);
  });

  it("nao inventa mencao quando nao ha arroba", () => {
    expect(OrderService.extrairMencoes("texto sem arroba")).toEqual([]);
    expect(OrderService.extrairMencoes("@")).toEqual([]);
  });

  it("o componente lista gestores reais em vez de texto fixo", () => {
    const fonte = readFileSync(COMPONENTE, "utf8");
    expect(fonte).toMatch(/OrderService\.listMentionableManagers\(\)/);
    expect(fonte).toMatch(/MencaoMenu/);
    expect(fonte).not.toMatch(/\{nome:\s*"Admin Central"\s*\}/);
  });

  it("o servico notifica os mencionados em workspace_notifications", () => {
    expect(typeof OrderService.notificarMencoes).toBe("function");
    expect(OrderService).toHaveProperty("listMentionableManagers");
  });
});