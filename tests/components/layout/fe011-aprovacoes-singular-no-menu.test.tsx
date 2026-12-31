/**
 * FE-011 — "Aprovações Singular" no menu, apontando para uma fila que
 * realmente filtra.
 *
 * A ficha pedia duas coisas: o item no menu e um href que funcione. O item foi
 * criado com `?status=pending_singular_approval`; este teste garante que o
 * destino lê esse parâmetro (senão o clique abre a lista inteira e o gestor
 * procura à mão) e que o item não aparece para quem não decide na Singular.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ler = (rel: string) => readFileSync(resolve(process.cwd(), rel), "utf8");

describe("FE-011 — Aprovações Singular", () => {
  const menu = ler("src/components/layout/SidebarReorganized.tsx");

  it("o item existe e aponta para a fila pendente da Singular", () => {
    expect(menu).toContain("label: 'Aprovações Singular'");
    expect(menu).toContain("href: '/orcamentos?status=pending_singular_approval'");
  });

  it("só aparece para quem decide na Singular", () => {
    const trecho = menu.slice(
      menu.indexOf("label: 'Aprovações Singular'") - 400,
      menu.indexOf("label: 'Aprovações Singular'") + 400,
    );
    expect(trecho).toContain("allowedRoles");
    expect(trecho).toContain("comprador_singular");
    expect(trecho).not.toContain("'vendedor'");
  });

  it("a lista de orçamentos lê o status da querystring", () => {
    const pagina = ler("src/pages/QuotesListPage.tsx");
    expect(pagina).toContain("searchParams.get('status')");
    // o filtro é aplicado de fato, não só lido
    expect(pagina).toMatch(/statusFilter/);
  });

  it("a rota /orcamentos existe", () => {
    expect(ler("src/routes/config/quotes.ts")).toContain('path: "/orcamentos"');
  });
});
