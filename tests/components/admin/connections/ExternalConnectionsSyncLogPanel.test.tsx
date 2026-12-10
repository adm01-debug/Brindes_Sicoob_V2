import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const mocks = vi.hoisted(() => ({
  result: { data: [] as unknown[], error: null as { message: string } | null },
}));

vi.mock("@/lib/supabase-untyped", () => ({
  untypedFrom: () => ({
    select: () => ({
      order: () => ({
        limit: () => Promise.resolve(mocks.result),
      }),
    }),
  }),
}));

import { ExternalConnectionsSyncLogPanel } from "@/components/admin/connections/ExternalConnectionsSyncLogPanel";

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ExternalConnectionsSyncLogPanel />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mocks.result = { data: [], error: null };
});

describe("ExternalConnectionsSyncLogPanel (DB-44)", () => {
  it("mostra 'nunca executado' para os 3 alvos quando a tabela está vazia", async () => {
    renderPanel();
    const linhas = await screen.findAllByText("nunca executado");
    expect(linhas).toHaveLength(3);
    expect(screen.getByTestId("sync-log-espelho_fornecedores").textContent).toContain("Fornecedores");
    expect(screen.getByTestId("sync-log-espelho_transportadoras").textContent).toContain("Transportadoras");
    expect(screen.getByTestId("sync-log-espelho_colaboradores").textContent).toContain("Colaboradores");
  });

  it("mostra status, contagens e usa só a execução mais recente por alvo", async () => {
    mocks.result = {
      data: [
        {
          id: "2", fonte: "singu", alvo: "espelho_fornecedores",
          iniciado_em: "2026-12-10T03:00:00Z", finalizado_em: "2026-12-10T03:00:05Z",
          status: "sucesso", registros_lidos: 50, registros_gravados: 48, registros_desativados: 2, erro: null,
        },
        {
          id: "1", fonte: "singu", alvo: "espelho_fornecedores",
          iniciado_em: "2026-12-09T03:00:00Z", finalizado_em: "2026-12-09T03:00:05Z",
          status: "erro", registros_lidos: 0, registros_gravados: 0, registros_desativados: 0, erro: "timeout",
        },
        {
          id: "3", fonte: "departamento_pessoal", alvo: "espelho_colaboradores",
          iniciado_em: "2026-12-10T04:00:00Z", finalizado_em: null,
          status: "erro", registros_lidos: 0, registros_gravados: 0, registros_desativados: 0, erro: "credencial expirada",
        },
      ],
      error: null,
    };
    renderPanel();
    await screen.findByText("sucesso");
    expect(screen.getByText("48 gravados · 2 desativados de 50 lidos")).toBeTruthy();
    expect(screen.getAllByText("erro")).toHaveLength(1);
    expect(screen.getByText("nunca executado")).toBeTruthy();
  });

  it("mostra erro quando a consulta falha", async () => {
    mocks.result = { data: [], error: { message: "falhou" } };
    renderPanel();
    await screen.findByText("Falha ao consultar o histórico de sincronização.");
  });
});
