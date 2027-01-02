// @vitest-environment jsdom
// As visões sicoob_budget_audit e v_full_scope_grants existem no banco e não
// tinham tela: a divergência de verba só aparecia para quem rodasse SQL.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AuditEvidenceDashboard from "@/pages/admin/AuditEvidenceDashboard";

const banco = vi.hoisted(() => ({ respostas: {} as Record<string, { data: unknown; error: unknown }> }));
vi.mock("@/integrations/supabase/client", () => {
  const consulta = (tabela: string) => {
    const q: Record<string, unknown> = {};
    for (const metodo of ["select", "order", "limit", "eq", "gte", "in", "not"]) q[metodo] = () => q;
    q.then = (ok: (valor: unknown) => unknown) => Promise.resolve(banco.respostas[tabela] ?? { data: [], error: null }).then(ok);
    return q;
  };
  return { supabase: { from: consulta, rpc: consulta } };
});

function abrir() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<HelmetProvider><MemoryRouter><QueryClientProvider client={client}><AuditEvidenceDashboard /></QueryClientProvider></MemoryRouter></HelmetProvider>);
}

describe("AuditEvidenceDashboard — reconciliação de verba e escopo total", () => {
  beforeEach(() => { banco.respostas = {}; });

  it("mostra o posto com divergência entre verba gravada e pedidos", async () => {
    banco.respostas.sicoob_budget_audit = { error: null, data: [{
      pa_id: "pa-1", pa_nome: "PA Centro", ano: 2026, mes: 12,
      verba_total: 1000, verba_registrada: 700, verba_calculada_pedidos: 500, discrepancia: 200,
    }] };
    abrir();
    await userEvent.click(screen.getByRole("tab", { name: /Reconciliação de Verba/i }));
    expect(await screen.findByText("PA Centro")).toBeTruthy();
    expect(screen.getByText("12/2026")).toBeTruthy();
    expect(screen.getByText(/R\$\s*200,00/)).toBeTruthy();
  });

  it("avisa quando a leitura das concessões falha, em vez de dizer que não há", async () => {
    banco.respostas.v_full_scope_grants = { data: null, error: new Error("negado") };
    abrir();
    await userEvent.click(screen.getByRole("tab", { name: /Escopo Total/i }));
    expect(await screen.findByText(/Não foi possível carregar as concessões/i)).toBeTruthy();
    expect(screen.queryByText(/Nenhuma concessão/i)).toBeNull();
  });
});
