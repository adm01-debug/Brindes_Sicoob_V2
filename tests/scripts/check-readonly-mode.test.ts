import { describe, expect, it } from "vitest";
// @ts-expect-error -- script .mjs sem tipos
import { verificar } from "../../scripts/check-readonly-mode.mjs";

const catalogo = (chaves: string[]) =>
  "export type SystemFeatureKey =\n" + chaves.map((c) => `  | "${c}"`).join("\n") + ";\n";

describe("check-readonly-mode", () => {
  it("flag no catalogo sem nenhum leitor e achado", () => {
    const achados = verificar({
      chaves: ["feature_a", "feature_b"],
      arquivos: [
        { relativo: "src/lib/system-features.ts", texto: catalogo(["feature_a", "feature_b"]) },
        { relativo: "src/App.tsx", texto: "useSystemFeature('feature_a')" },
      ],
      arquivoManutencaoExiste: false,
    });
    expect(achados).toHaveLength(1);
    expect(achados[0].tipo).toBe("flag-sem-leitor");
    expect(achados[0].chave).toBe("feature_b");
  });

  it("o proprio catalogo nao conta como leitor", () => {
    const achados = verificar({
      chaves: ["feature_a"],
      arquivos: [{ relativo: "src/lib/system-features.ts", texto: catalogo(["feature_a"]) }],
      arquivoManutencaoExiste: false,
    });
    expect(achados.map((a: { tipo: string }) => a.tipo)).toEqual(["flag-sem-leitor"]);
  });

  it("tudo lido e sem arquivo de manutencao passa", () => {
    const achados = verificar({
      chaves: ["feature_a"],
      arquivos: [
        { relativo: "src/lib/system-features.ts", texto: catalogo(["feature_a"]) },
        { relativo: "src/contexts/X.tsx", texto: "useSystemFeature('feature_a')" },
      ],
      arquivoManutencaoExiste: false,
    });
    expect(achados).toEqual([]);
  });

  it("maintenance.json commitado e sempre achado", () => {
    const achados = verificar({
      chaves: [],
      arquivos: [],
      arquivoManutencaoExiste: true,
    });
    expect(achados.map((a: { tipo: string }) => a.tipo)).toEqual(["manutencao-commitada"]);
  });
});
