import { describe, expect, it } from "vitest";
import { DIAS_DE_RETENCAO_DA_LIXEIRA, diasNaLixeira } from "@/services/sicoob/quotesTrashService";

describe("diasNaLixeira", () => {
  const hoje = new Date("2026-12-24T12:00:00Z");

  it("conta os dias inteiros desde a exclusao", () => {
    expect(diasNaLixeira("2026-12-20T12:00:00Z", hoje)).toBe(4);
  });

  it("exclusao de hoje e zero dias", () => {
    expect(diasNaLixeira("2026-12-24T09:00:00Z", hoje)).toBe(0);
  });

  it("nao devolve negativo para data no futuro", () => {
    expect(diasNaLixeira("2026-12-30T12:00:00Z", hoje)).toBe(0);
  });

  it("data invalida nao quebra a tela", () => {
    expect(diasNaLixeira("nao-e-data", hoje)).toBe(0);
  });
});

describe("retencao legal", () => {
  it("segue o ADR 0008 (5 anos)", () => {
    expect(DIAS_DE_RETENCAO_DA_LIXEIRA).toBe(5 * 365);
  });
});
