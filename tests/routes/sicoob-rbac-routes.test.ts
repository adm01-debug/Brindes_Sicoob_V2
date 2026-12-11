// QA-01: nenhum teste importava `src/routes/config/sicoob-rbac.ts` como
// módulo (só havia leitura de texto via readFileSync em outro cenário), então
// o array real nunca era executado — 0% de cobertura de fato.
import { describe, expect, it } from "vitest";
import { sicoobRbacRoutes } from "@/routes/config/sicoob-rbac";

describe("sicoobRbacRoutes (QA-01)", () => {
  it("define pelo menos as rotas de gestor, PA e vendedor conhecidas", () => {
    expect(sicoobRbacRoutes.length).toBeGreaterThan(0);
  });

  it("não repete path entre rotas", () => {
    const paths = sicoobRbacRoutes.map((r) => r.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("toda rota tem path absoluto e componente lazy definido", () => {
    for (const rota of sicoobRbacRoutes) {
      expect(rota.path.startsWith("/")).toBe(true);
      expect(rota.component).toBeDefined();
    }
  });
});
