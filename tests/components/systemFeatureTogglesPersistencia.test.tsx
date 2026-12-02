import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const toastSuccess = vi.fn();
const toastError = vi.fn();
const updateMock = vi.fn();

vi.mock("sonner", () => ({
  toast: { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) },
}));

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ isDev: true }) }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        like: () =>
          Promise.resolve({
            data: [{ key: "feature_cart_system", value: true }],
            error: null,
          }),
      }),
      update: (payload: unknown) => ({
        eq: (_coluna: string, valor: string) => ({
          select: () => updateMock(payload, valor),
        }),
      }),
    }),
  },
}));

import { SystemFeatureToggles } from "@/components/admin/SystemFeatureToggles";

async function abrir() {
  render(<SystemFeatureToggles />);
  await waitFor(() => expect(screen.getByText(/Feature Flags/i)).toBeInTheDocument());
  return screen.getAllByRole("switch");
}

describe("SystemFeatureToggles só diz 'atualizado' quando gravou (ADM-19)", () => {
  beforeEach(() => {
    toastSuccess.mockReset();
    toastError.mockReset();
    updateMock.mockReset();
  });

  it("acusa erro e desfaz o toggle quando o UPDATE não encontra a chave", async () => {
    // UPDATE sem linha afetada: o PostgREST devolve lista vazia e error null.
    updateMock.mockResolvedValue({ data: [], error: null });
    const switches = await abrir();
    const carrinho = switches[0];
    expect(carrinho).toBeChecked();

    await userEvent.click(carrinho);

    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(String(toastError.mock.calls[0]?.[1]?.description ?? "")).toMatch(
      /não existe em system_settings/i,
    );
    // Rollback: volta ao estado anterior em vez de mentir que salvou.
    await waitFor(() => expect(carrinho).toBeChecked());
  });

  it("confirma quando o UPDATE devolve a linha gravada", async () => {
    updateMock.mockResolvedValue({ data: [{ key: "feature_cart_system" }], error: null });
    const switches = await abrir();
    const carrinho = switches[0];

    await userEvent.click(carrinho);

    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
    expect(toastError).not.toHaveBeenCalled();
    expect(updateMock).toHaveBeenCalledWith({ value: false }, "feature_cart_system");
    await waitFor(() => expect(carrinho).not.toBeChecked());
  });
});
