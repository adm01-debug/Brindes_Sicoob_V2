import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock("@/services/bitrixSyncService", () => ({
  createBitrixDeal: mocks.create,
  updateBitrixDeal: mocks.update,
}));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.error } }));

import { BitrixDealDialog } from "@/components/admin/connections/BitrixDealDialog";
import { buildDealInput, EMPTY_DEAL_FORM } from "@/components/admin/connections/bitrixDealForm";

beforeEach(() => vi.clearAllMocks());

describe("buildDealInput (EDG-10)", () => {
  it("criar exige título e converte valor em formato brasileiro", () => {
    expect(buildDealInput("create", EMPTY_DEAL_FORM).error).toMatch(/título/);
    const { input } = buildDealInput("create", { ...EMPTY_DEAL_FORM, title: " Kit Natal ", value: "1.234,50", currency: "brl", comments: "urgente" });
    expect(input).toEqual({ title: "Kit Natal", value: 1234.5, currency: "BRL", comments: "urgente" });
  });

  it("atualizar exige ID e ao menos um campo além da moeda padrão vazia", () => {
    expect(buildDealInput("update", EMPTY_DEAL_FORM).error).toMatch(/ID do negócio/);
    expect(buildDealInput("update", { ...EMPTY_DEAL_FORM, id: "77", currency: "" }).error).toMatch(/ao menos um campo/);
    expect(buildDealInput("update", { ...EMPTY_DEAL_FORM, id: "77", currency: "", stage: "WON" }).input).toEqual({ id: "77", stage: "WON" });
  });

  it("recusa valor negativo e moeda fora do padrão", () => {
    expect(buildDealInput("create", { ...EMPTY_DEAL_FORM, title: "x", value: "-1" }).error).toMatch(/maior ou igual a zero/);
    expect(buildDealInput("create", { ...EMPTY_DEAL_FORM, title: "x", currency: "REAL" }).error).toMatch(/3 letras/);
  });
});

describe("BitrixDealDialog", () => {
  it("cria o negócio, avisa e fecha", async () => {
    mocks.create.mockResolvedValue({ id: "901", mirrored: true });
    const onOpenChange = vi.fn();
    render(<BitrixDealDialog mode="create" open onOpenChange={onOpenChange} />);
    fireEvent.change(screen.getByLabelText(/Título/), { target: { value: "Kit Natal" } });
    fireEvent.click(screen.getByRole("button", { name: "Criar negócio" }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Negócio 901 criado no Bitrix24."));
    expect(mocks.create).toHaveBeenCalledWith({ title: "Kit Natal", currency: "BRL" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("não chama a edge sem título e mostra o motivo", () => {
    render(<BitrixDealDialog mode="create" open onOpenChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Criar negócio" }));
    expect(mocks.error).toHaveBeenCalledWith("Informe o título do negócio.");
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("atualiza pelo ID e avisa quando o espelho local não acompanhou", async () => {
    mocks.update.mockResolvedValue({ id: "77", updated: true, mirrored: false });
    render(<BitrixDealDialog mode="update" open onOpenChange={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/ID do negócio/), { target: { value: "77" } });
    fireEvent.change(screen.getByLabelText(/Etapa/), { target: { value: "WON" } });
    fireEvent.click(screen.getByRole("button", { name: "Atualizar negócio" }));
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ id: "77", stage: "WON", currency: "BRL" }));
    expect(mocks.success).toHaveBeenCalledWith(expect.stringContaining("espelho local será corrigido"));
  });

  it("mostra o erro da edge e mantém o diálogo aberto", async () => {
    mocks.create.mockRejectedValue(new Error("Bitrix24 indisponível"));
    const onOpenChange = vi.fn();
    render(<BitrixDealDialog mode="create" open onOpenChange={onOpenChange} />);
    fireEvent.change(screen.getByLabelText(/Título/), { target: { value: "X" } });
    fireEvent.click(screen.getByRole("button", { name: "Criar negócio" }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith("Bitrix24 indisponível"));
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
