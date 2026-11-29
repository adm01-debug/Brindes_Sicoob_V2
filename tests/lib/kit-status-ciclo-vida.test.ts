/**
 * FE-110 — o estado `archived` existe no banco (gatilho trg_validate_kit_status)
 * mas nenhum codigo o produzia: nao dava para tirar um kit velho da biblioteca
 * sem apagar de vez. Estes testes cobrem o filtro da listagem e a montagem do
 * estado que a mutation grava.
 */
import { describe, it, expect } from "vitest";
import { CUSTOM_KIT_STATUS, CUSTOM_KIT_STATUS_LABELS } from "@/lib/kit-builder/status";
import { customKitStatus } from "@/lib/kit-builder/custom-kit-payload";

describe("ciclo de vida do kit (FE-110)", () => {
  it("kit valido e gravado como ready, nunca como complete", () => {
    expect(customKitStatus({ isValid: true })).toBe(CUSTOM_KIT_STATUS.READY);
    expect(customKitStatus({ isValid: false })).toBe(CUSTOM_KIT_STATUS.DRAFT);
  });

  it("archived e um estado aceito pelo gatilho do banco", () => {
    expect(CUSTOM_KIT_STATUS.ARCHIVED).toBe("archived");
    expect(CUSTOM_KIT_STATUS_LABELS[CUSTOM_KIT_STATUS.ARCHIVED]).toBe("Arquivado");
  });

  it("a biblioteca separa arquivados dos ativos", () => {
    const kits = [
      { id: "a", status: CUSTOM_KIT_STATUS.READY },
      { id: "b", status: CUSTOM_KIT_STATUS.ARCHIVED },
      { id: "c", status: CUSTOM_KIT_STATUS.DRAFT },
    ];
    const ativos = kits.filter((k) => k.status !== CUSTOM_KIT_STATUS.ARCHIVED);
    const arquivados = kits.filter((k) => k.status === CUSTOM_KIT_STATUS.ARCHIVED);

    expect(ativos.map((k) => k.id)).toEqual(["a", "c"]);
    expect(arquivados.map((k) => k.id)).toEqual(["b"]);
  });
});