import { describe, expect, it } from "vitest";
import { rolesForSicoobPath } from "@/lib/access/role-policy";
import { sicoobShortcutsForRoles } from "@/lib/navigation/mobile-nav-roles";

const hrefs = (roles: readonly string[]) => sicoobShortcutsForRoles(roles).map((item) => item.href);

describe("atalhos Sicoob da navegação mobile", () => {
  it("não oferece nada sem papel carregado", () => {
    expect(sicoobShortcutsForRoles([])).toEqual([]);
    expect(sicoobShortcutsForRoles(undefined)).toEqual([]);
  });

  it("dá ao vendedor pedidos, kanban e painel de vendas, sem verba", () => {
    expect(hrefs(["vendedor"])).toEqual([
      "/sicoob/pedidos",
      "/vendedor/dashboard",
      "/sicoob/pedidos/kanban",
    ]);
  });

  it("dá ao gerente de PA pedidos, verba e kanban", () => {
    expect(hrefs(["gerente_pa"])).toEqual([
      "/sicoob/pedidos",
      "/pa/verba",
      "/sicoob/pedidos/kanban",
    ]);
  });

  it("dá ao dev todos os atalhos declarados", () => {
    expect(hrefs(["dev"])).toHaveLength(4);
  });

  it("só aponta para rotas com regra de acesso declarada", () => {
    for (const href of hrefs(["dev"])) {
      expect(rolesForSicoobPath(href).length).toBeGreaterThan(0);
    }
  });
});
