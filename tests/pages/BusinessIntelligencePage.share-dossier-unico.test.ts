import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("BusinessIntelligencePage: botão de compartilhar dossiê", () => {
  it("aparece uma única vez (cabeçalho, ao lado de exportar); antes havia outra cópia dentro das zonas de inteligência", () => {
    const source = readFileSync("src/pages/BusinessIntelligencePage.tsx", "utf8");
    expect(source.match(/<ShareDossierButton\b/g)).toHaveLength(1);
    expect(source.match(/<ExportDossierButton\b/g)).toHaveLength(1);
  });
});
