import { describe, expect, it } from "vitest";
import { competenciaAtual, validarRemanejamento } from "@/hooks/sicoob/useRemanejamentoVerba";

const base = {
  origemPaId: "pa-a",
  destinoPaId: "pa-b",
  valor: "1500,50",
  motivo: "Pedido aprovado do PA sem saldo",
};

describe("validarRemanejamento", () => {
  it("aceita origem, destino, valor e motivo validos", () => {
    expect(validarRemanejamento(base)).toBeNull();
  });

  it("recusa origem igual ao destino", () => {
    expect(validarRemanejamento({ ...base, destinoPaId: "pa-a" })).toMatch(/diferentes/);
  });

  it("recusa valor zero ou nao numerico", () => {
    expect(validarRemanejamento({ ...base, valor: "0" })).toMatch(/maior que zero/);
    expect(validarRemanejamento({ ...base, valor: "abc" })).toMatch(/maior que zero/);
  });

  it("recusa motivo curto demais", () => {
    expect(validarRemanejamento({ ...base, motivo: "curto" })).toMatch(/motivo/);
  });

  it("exige os dois postos", () => {
    expect(validarRemanejamento({ ...base, origemPaId: "" })).toMatch(/origem/);
  });
});

describe("competenciaAtual", () => {
  it("usa o fuso da operacao: 01/01 02:00 UTC ainda e dezembro em Sao Paulo", () => {
    expect(competenciaAtual(new Date("2027-01-01T02:00:00.000Z"))).toEqual({ ano: 2026, mes: 12 });
  });

  it("meio do mes resolve para o proprio mes", () => {
    expect(competenciaAtual(new Date("2026-12-15T15:00:00.000Z"))).toEqual({ ano: 2026, mes: 12 });
  });
});
