import { describe, expect, it } from "vitest";
import {
  READONLY_OFF,
  escritaBloqueada,
  fromFilePayload,
  fromFlag,
  maintenanceCopy,
  podeEscreverEmModoLeitura,
  resolveReadonlyMode,
} from "@/lib/readonly-mode";

describe("modo leitura (DOC-35)", () => {
  it("nada ligado nao bloqueia ninguem", () => {
    expect(READONLY_OFF).toEqual({ active: false, source: null, message: null });
    expect(escritaBloqueada(READONLY_OFF, "dev")).toBe(false);
    expect(escritaBloqueada(READONLY_OFF, null)).toBe(false);
  });

  it("flag ligada bloqueia escrever para todo mundo, menos para dev", () => {
    const estado = fromFlag(true);
    expect(estado).toEqual({ active: true, source: "flag", message: null });
    expect(escritaBloqueada(estado, null)).toBe(true);
    expect(escritaBloqueada(estado, "admin")).toBe(true);
    expect(escritaBloqueada(estado, "gestor_compras")).toBe(true);
    expect(escritaBloqueada(estado, "dev")).toBe(false);
  });

  it("comparacao de papel ignora caixa e espaco", () => {
    expect(podeEscreverEmModoLeitura(" DEV ")).toBe(true);
    expect(podeEscreverEmModoLeitura("Dev")).toBe(true);
    expect(podeEscreverEmModoLeitura("")).toBe(false);
    expect(podeEscreverEmModoLeitura(undefined)).toBe(false);
  });

  it("arquivo de manutencao so vale com enabled true", () => {
    expect(fromFilePayload({ enabled: true })).toMatchObject({ active: true, source: "arquivo" });
    expect(fromFilePayload({ enabled: false })).toEqual(READONLY_OFF);
    expect(fromFilePayload({ enabled: "true" })).toEqual(READONLY_OFF);
    expect(fromFilePayload({})).toEqual(READONLY_OFF);
    expect(fromFilePayload(null)).toEqual(READONLY_OFF);
    expect(fromFilePayload("<html>404</html>")).toEqual(READONLY_OFF);
  });

  it("mensagem do arquivo e saneada e exposta no banner", () => {
    const estado = fromFilePayload({ enabled: true, message: "  Restore em andamento  " });
    expect(estado.message).toBe("Restore em andamento");
    expect(maintenanceCopy(estado).body).toBe("Restore em andamento");
    expect(fromFilePayload({ enabled: true, message: "   " }).message).toBeNull();
    expect(fromFilePayload({ enabled: true, message: 42 }).message).toBeNull();
  });

  it("sem mensagem propria o banner usa o texto padrao, e nao vazio", () => {
    const { title, body } = maintenanceCopy(READONLY_OFF);
    expect(title).toBe("Sistema em modo leitura");
    expect(body.length).toBeGreaterThan(20);
  });

  it("flag vence o arquivo e herda a mensagem dele", () => {
    const arquivo = fromFilePayload({ enabled: true, message: "volto as 18h" });
    const estado = resolveReadonlyMode(true, arquivo);
    expect(estado.source).toBe("flag");
    expect(estado.message).toBe("volto as 18h");
  });

  it("arquivo ligado e flag desligada ainda bloqueia (banco fora do ar)", () => {
    const arquivo = fromFilePayload({ enabled: true });
    expect(resolveReadonlyMode(false, arquivo).active).toBe(true);
  });
});
