import { describe, expect, it } from "vitest";
import {
  apontamentoValido,
  loteAceitaApontamento,
  loteAceitaInspecao,
  loteEncerrado,
  materialConfirmado,
  notaInspecaoValida,
  podeAprovarLote,
  quantidadePendente,
  taxaRejeicao,
} from "@/lib/sicoob/productionBatch";

describe("PLB-42 lote de produção", () => {
  it("só aceita apontamento em produção e não em lote encerrado", () => {
    expect(loteAceitaApontamento("in_production")).toBe(true);
    expect(loteAceitaApontamento("draft")).toBe(false);
    expect(loteAceitaInspecao("inspected")).toBe(true);
    expect(loteAceitaInspecao("approved")).toBe(false);
    expect(loteEncerrado("rejected")).toBe(true);
    expect(loteEncerrado("in_production")).toBe(false);
  });

  it("material não confirmado bloqueia o apontamento", () => {
    expect(materialConfirmado({ material_confirmado_em: null })).toBe(false);
    expect(materialConfirmado({ material_confirmado_em: "2026-12-29T10:00:00Z" })).toBe(true);
  });

  it("pendente nunca fica negativo", () => {
    expect(quantidadePendente({ quantidade_planejada: 100, quantidade_produzida: 40, quantidade_rejeitada: 10 })).toBe(50);
    expect(quantidadePendente({ quantidade_planejada: 10, quantidade_produzida: 10, quantidade_rejeitada: 0 })).toBe(0);
  });

  it("somatório acima do planejado é inválido", () => {
    expect(apontamentoValido({ quantidade_planejada: 100 }, 80, 20)).toBe(true);
    expect(apontamentoValido({ quantidade_planejada: 100 }, 80, 21)).toBe(false);
    expect(apontamentoValido({ quantidade_planejada: 100 }, -1, 0)).toBe(false);
    expect(apontamentoValido({ quantidade_planejada: 100 }, 10.5, 0)).toBe(false);
  });

  it("taxa de rejeição é percentual arredondado", () => {
    expect(taxaRejeicao({ quantidade_planejada: 200, quantidade_rejeitada: 5 })).toBe(3);
    expect(taxaRejeicao({ quantidade_planejada: 0, quantidade_rejeitada: 0 })).toBe(0);
  });

  it("aprovar exige produção completa e zero rejeição", () => {
    expect(podeAprovarLote({ quantidade_planejada: 10, quantidade_produzida: 10, quantidade_rejeitada: 0 })).toBe(true);
    expect(podeAprovarLote({ quantidade_planejada: 10, quantidade_produzida: 9, quantidade_rejeitada: 0 })).toBe(false);
    expect(podeAprovarLote({ quantidade_planejada: 10, quantidade_produzida: 10, quantidade_rejeitada: 1 })).toBe(false);
  });

  it("nota de inspeção exige contexto", () => {
    expect(notaInspecaoValida("curta")).toBe(false);
    expect(notaInspecaoValida("   conferido costura e bordado   ")).toBe(true);
  });
});