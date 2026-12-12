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

  // ADM-13: a matriz só auditava o subconjunto Sicoob; 46 rotas do roteador
  // (catálogo, orçamentos, pedidos, aliases públicos) ficavam fora e a página
  // "Auditoria RBAC" mostrava um retrato incompleto do acesso real.
  it("audita TODA rota montada no roteador, não só as Sicoob", () => {
    const foraDaMatriz = [...reais].filter((p) => p !== "*" && !matriz.has(p)).sort();
    expect(foraDaMatriz).toEqual([]);
  });

  it("a guarda declarada na matriz é a guarda real do roteador", () => {
    const inventario = JSON.parse(readFileSync(join(RAIZ, "inventario/estado/rotas.json"), "utf8")) as {
      rotas: { caminho: string; guardas?: string[] }[];
    };
    const guardaReal = (guardas: string[] | undefined): string => {
      const g = guardas ?? [];
      if (g.includes("DevRoute")) return "DevRoute";
      if (g.includes("AdminRoute")) return "AdminRoute";
      if (g.includes("SicoobRoute")) return "SicoobRoute";
      if (g.includes("ProtectedRoute")) return "ProtectedRoute";
      return "public";
    };
    // Só compara o que o inventário conhece: ele é regenerado por workflow
    // semanal, então uma rota recém-criada pode ainda não estar lá — a
    // cobertura acima já cobre esse caso lendo o código-fonte.
    const divergentes = inventario.rotas
      .filter((rota) => rota.caminho !== "*" && matriz.has(rota.caminho))
      .filter((rota) => matriz.get(rota.caminho)!.guard !== guardaReal(rota.guardas))
      .map((rota) => `${rota.caminho}: matriz=${matriz.get(rota.caminho)!.guard} roteador=${guardaReal(rota.guardas)}`)
      .sort();
    expect(divergentes).toEqual([]);
  });
});