import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildCopilotMockFlags } from "@/components/bi/BIAiCopilot";

describe("ADM-34 copiloto do BI nao apresenta dado simulado como real", () => {
  it("marca cada fonte que veio do cenario de demonstracao", () => {
    const flags = buildCopilotMockFlags({
      biIsMock: false,
      affinityIsMock: true,
      trendsIsMock: false,
      seasonalityIsMock: true,
      vsIsMock: false,
    });
    expect(flags.isMock).toBe(true);
    expect(flags.mockedSources).toEqual(["afinidade", "sazonalidade"]);
  });

  it("nao acusa demo quando todos os dados sao reais", () => {
    const flags = buildCopilotMockFlags({
      biIsMock: false,
      affinityIsMock: false,
      trendsIsMock: false,
      seasonalityIsMock: false,
      vsIsMock: false,
    });
    expect(flags.isMock).toBe(false);
    expect(flags.mockedSources).toEqual([]);
  });

  it("o payload e a tela carregam o aviso, e a edge manda declarar o demo", () => {
    const copilot = readFileSync(
      resolve(__dirname, "../../src/components/bi/BIAiCopilot.tsx"),
      "utf8",
    );
    expect(copilot).toMatch(/\.\.\.args\.mockFlags,/);
    expect(copilot).toMatch(/mockFlags\.isMock &&/);

    const edge = readFileSync(
      resolve(__dirname, "../../supabase/functions/bi-copilot/index.ts"),
      "utf8",
    );
    expect(edge).toContain("isMock=true");
  });
});
