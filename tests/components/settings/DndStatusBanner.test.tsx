/**
 * DB-24: `is_dnd_active()` nao tinha consumidor em src/. A tela de preferencias
 * passou a avisar quando o periodo de silencio esta valendo agora.
 */
import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "../render-helpers";
import { supabase } from "@/integrations/supabase/client";
import { DndStatusBanner } from "@/components/settings/NotificationPreferences";

describe("DndStatusBanner", () => {
  it("nao consulta o banco nem aparece quando o Nao Perturbe esta desligado", () => {
    const rpc = vi.mocked(supabase.rpc);
    rpc.mockClear();

    const { container } = renderWithProviders(<DndStatusBanner enabled={false} />);

    expect(container).toBeEmptyDOMElement();
    expect(rpc).not.toHaveBeenCalledWith("is_dnd_active");
  });

  it("avisa que o silencio esta ativo agora", async () => {
    vi.mocked(supabase.rpc).mockResolvedValue({ data: true, error: null } as never);

    renderWithProviders(<DndStatusBanner enabled />);

    expect(await screen.findByText(/Silêncio ativo agora/i)).toBeInTheDocument();
    expect(vi.mocked(supabase.rpc)).toHaveBeenCalledWith("is_dnd_active");
  });

  it("diz que a entrega e normal fora do periodo", async () => {
    vi.mocked(supabase.rpc).mockResolvedValue({ data: false, error: null } as never);

    renderWithProviders(<DndStatusBanner enabled />);

    expect(await screen.findByText(/Fora do período de silêncio/i)).toBeInTheDocument();
  });
});
