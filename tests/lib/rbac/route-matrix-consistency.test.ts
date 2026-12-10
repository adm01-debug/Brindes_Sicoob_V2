import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { RBAC_ROUTES } from "@/lib/rbac/route-matrix";
import { SICOOB_ROUTE_ACCESS } from "@/lib/access/role-policy";

const RAIZ = process.cwd();
const CONFIG_DIR = join(RAIZ, "src/routes/config");

function extrairPaths(arquivo: string): string[] {
  const texto = readFileSync(join(RAIZ, arquivo), "utf8");
  return [...texto.matchAll(/path:\s*["']([^"']+)["']/g), ...texto.matchAll(/path="([^"]+)"/g)]
    .map((m) => m[1]);
}

/** Rotas realmente montadas: configs por módulo + as declaradas direto no App/AuthEntry. */
function rotasReais(): Set<string> {
  const paths = new Set<string>();
  for (const arquivo of readdirSync(CONFIG_DIR).filter((f) => f.endsWith(".ts"))) {
    for (const p of extrairPaths(`src/routes/config/${arquivo}`)) paths.add(p);
  }
  for (const arquivo of ["src/App.tsx", "src/AuthEntry.tsx"]) {
    for (const p of extrairPaths(arquivo)) paths.add(p);
  }
  return paths;
}

describe("matriz RBAC de rotas (ADM-13)", () => {
  const reais = rotasReais();
  const matriz = new Map(RBAC_ROUTES.map((r) => [r.path, r]));

  it("não lista rota que não existe no roteador", () => {
    const fantasmas = RBAC_ROUTES.map((r) => r.path).filter((p) => !reais.has(p));
    expect(fantasmas).toEqual([]);
  });

  it("audita toda rota de SICOOB_ROUTE_ACCESS com guard SicoobRoute", () => {
    const semAuditoria = Object.keys(SICOOB_ROUTE_ACCESS).filter((p) => {
      const entrada = matriz.get(p);
      return !entrada || entrada.guard !== "SicoobRoute";
    });
    expect(semAuditoria).toEqual([]);
  });

  it("audita toda rota Sicoob montada no roteador", () => {
    const montadas = [...reais].filter((p) => /^\/(gestor|sicoob|vendedor|pa|relatorios\/sicoob|kpis\/sicoob|dashboard-pa)/.test(p));
    const foraDaMatriz = montadas.filter((p) => !matriz.has(p));
    expect(foraDaMatriz).toEqual([]);
  });
});