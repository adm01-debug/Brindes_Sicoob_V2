// QA-01: `summarizeRoutes` e `findInconsistencies` nunca eram chamados por
// nenhum teste (só `RBAC_ROUTES` era lido como dado), deixando a lógica real
// de auditoria da matriz RBAC sem cobertura.
import { describe, expect, it } from "vitest";
import { RBAC_ROUTES, findInconsistencies, summarizeRoutes } from "@/lib/rbac/route-matrix";

describe("summarizeRoutes (QA-01)", () => {
  it("soma o total e agrupa por papel batendo com a matriz real", () => {
    const resumo = summarizeRoutes();
    expect(resumo.total).toBe(RBAC_ROUTES.length);
    const somaPorPapel = Object.values(resumo.byRole).reduce((a, b) => a + b, 0);
    expect(somaPorPapel).toBe(RBAC_ROUTES.length);
    expect(resumo.mfa).toBe(RBAC_ROUTES.filter((r) => r.mfaAal2).length);
  });

  it("aceita uma lista customizada em vez da matriz global", () => {
    const resumo = summarizeRoutes([
      { path: "/a", label: "A", guard: "public", role: "public", mfaAal2: false, category: "public" },
      { path: "/b", label: "B", guard: "DevRoute", role: "dev", mfaAal2: true, category: "ops" },
    ]);
    expect(resumo).toEqual({
      total: 2,
      byRole: { public: 1, authenticated: 0, admin: 0, dev: 1, gestor_compras: 0, gerente_pa: 0, vendedor: 0 },
      mfa: 1,
    });
  });
});

describe("findInconsistencies (QA-01)", () => {
  it("a matriz real de produção não tem rota dev/admin inconsistente", () => {
    expect(findInconsistencies()).toEqual([]);
  });

  it("acusa rota dev sem guard DevRoute ou sem MFA/AAL2", () => {
    const problemas = findInconsistencies([
      { path: "/dev/x", label: "X", guard: "ProtectedRoute", role: "dev", mfaAal2: false, category: "ops" },
    ]);
    expect(problemas).toEqual([
      "/dev/x: role=dev mas guard=ProtectedRoute",
      "/dev/x: role=dev sem MFA/AAL2",
    ]);
  });

  it("acusa rota admin sem guard AdminRoute/DevRoute ou sem MFA/AAL2", () => {
    const problemas = findInconsistencies([
      { path: "/admin/x", label: "X", guard: "ProtectedRoute", role: "admin", mfaAal2: false, category: "admin" },
    ]);
    expect(problemas).toEqual([
      "/admin/x: role=admin mas guard=ProtectedRoute",
      "/admin/x: role=admin sem MFA/AAL2",
    ]);
  });

  it("não acusa rota pública ou autenticada comum", () => {
    const problemas = findInconsistencies([
      { path: "/catalogo", label: "Catálogo", guard: "public", role: "public", mfaAal2: false, category: "public" },
      { path: "/pedidos", label: "Pedidos", guard: "ProtectedRoute", role: "authenticated", mfaAal2: false, category: "user" },
    ]);
    expect(problemas).toEqual([]);
  });
});
