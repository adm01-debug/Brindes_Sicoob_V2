import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { ramos, segmentos, mutation } = vi.hoisted(() => ({
  ramos: [] as Record<string, unknown>[],
  segmentos: [] as Record<string, unknown>[],
  mutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
}));

ramos.push(
  { id: "r1", nome: "Indústria", slug: "industria", cor: "#111111", icone: "building-2", ativo: true, ordem: 0, descricao: null },
  { id: "r2", nome: "Serviços", slug: "servicos", cor: "#222222", icone: "building-2", ativo: false, ordem: 1, descricao: null },
);

segmentos.push(
  { id: "s1", ramo_atividade_id: "r1", nome: "Metalurgia", slug: "metalurgia", ativo: true, ordem: 0, icone: null, descricao: null },
  { id: "s2", ramo_atividade_id: "r2", nome: "Educação", slug: "educacao", ativo: false, ordem: 0, icone: null, descricao: null },
);

vi.mock("@/hooks/useRamoAtividade", () => ({
  useRamosAtividade: () => ({ data: ramos, isLoading: false, error: null }),
  useCreateRamoAtividade: mutation,
  useUpdateRamoAtividade: mutation,
  useDeleteRamoAtividade: mutation,
  useToggleRamoAtividade: mutation,
}));

vi.mock("@/hooks/useRamoAtividadeFilho", () => ({
  useSegmentos: () => ({ data: segmentos, isLoading: false, error: null }),
  useCreateSegmento: mutation,
  useUpdateSegmento: mutation,
  useDeleteSegmento: mutation,
  useToggleSegmento: mutation,
}));

import { RamosSegmentosManager } from "@/components/admin/ramos-segmentos-manager";

describe("RamosSegmentosManager", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lista ramos com seus segmentos e o total da taxonomia", () => {
    render(<RamosSegmentosManager />);
    expect(screen.getByText("Indústria")).toBeInTheDocument();
    expect(screen.getByText("Metalurgia")).toBeInTheDocument();
    expect(screen.getByText("Serviços")).toBeInTheDocument();
    expect(screen.getByText("2 ramos · 2 segmentos")).toBeInTheDocument();
  });

  it("filtra ramos e segmentos pela busca", async () => {
    render(<RamosSegmentosManager />);
    await userEvent.type(screen.getByLabelText("Buscar ramo ou segmento"), "metal");
    expect(screen.getByText("Indústria")).toBeInTheDocument();
    expect(screen.queryByText("Serviços")).not.toBeInTheDocument();
  });

  it("abre o diálogo de novo ramo", async () => {
    render(<RamosSegmentosManager />);
    await userEvent.click(screen.getByRole("button", { name: /novo ramo/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("O ramo agrupa segmentos e alimenta o filtro de público do catálogo.")).toBeInTheDocument();
  });
});
