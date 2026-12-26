/**
 * ADM-26 — 'Seções' do CMS precisa aparecer no site.
 *
 * SEO e Visual já eram aplicados; `cms_sections` era gravado pelo admin e lido
 * por ninguém. O marketing criava bloco de texto e o site não mudava.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const secoes = vi.hoisted(() => ({ valor: [] as unknown[] }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      if (tabela !== "cms_sections") throw new Error(`tabela inesperada: ${tabela}`);
      const consulta = {
        select: () => consulta,
        eq: (coluna: string, valor: unknown) => {
          consulta.filtros.push([coluna, valor]);
          return consulta;
        },
        order: () => Promise.resolve({ data: secoes.valor, error: null }),
        filtros: [] as [string, unknown][],
      };
      return consulta;
    },
  },
}));

import { CmsSections } from "@/components/cms/CmsSections";

function montar() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <CmsSections />
    </QueryClientProvider>,
  );
}

describe("CmsSections", () => {
  beforeEach(() => {
    secoes.valor = [];
  });

  it("não ocupa espaço quando não há seção ativa", async () => {
    const { container } = montar();
    await waitFor(() => expect(container.querySelector("[data-cms-sections]")).toBeNull());
  });

  it("renderiza título, subtítulo, corpo e link da seção", async () => {
    secoes.valor = [
      {
        id: "s1",
        name: "como-comprar",
        type: "texto",
        content: {
          title: "Como comprar",
          subtitle: "Três passos",
          body: "Escolha\nMonte",
          link_url: "/catalogo",
          link_text: "Ver catálogo",
        },
        sort_order: 1,
      },
    ];
    montar();

    expect(await screen.findByText("Como comprar")).toBeTruthy();
    expect(screen.getByText("Três passos")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ver catálogo" }).getAttribute("href")).toBe("/catalogo");
  });

  it("HTML de administrador é sanitizado antes de ir para a página", async () => {
    secoes.valor = [
      {
        id: "s2",
        name: "aviso",
        type: "html",
        content: { title: "Aviso", body: '<p>Ok</p><script>alert(1)</script><img src=x onerror="alert(2)">' },
        sort_order: 1,
      },
    ];
    const { container } = montar();

    await screen.findByText("Aviso");
    await waitFor(() => expect(container.querySelector(".prose")).not.toBeNull());
    const html = container.querySelector(".prose")?.innerHTML ?? "";
    expect(html).toContain("Ok");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
  });
});