/**
 * SystemAlertsSection — alertas de `notifications` com as RPCs de leitura (DB-24).
 *
 * O mock do client Supabase vem de tests/components/render-helpers (vi.mock global),
 * por isso o ajuste é feito por vi.mocked em vez de recriar o módulo.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderWithProviders } from "../render-helpers";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { supabase } from "@/integrations/supabase/client";

const alertas = [
  {
    id: "n-1",
    title: "Pedido 123 em produção",
    message: "O vendedor iniciou a produção.",
    category: "status",
    is_read: false,
    created_at: new Date().toISOString(),
    action_url: "/pedidos/123",
  },
];

function montarAlertas(naoLidas = 2) {
  const lista = {
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue({ data: alertas, error: null }),
  };
  const contagem = { eq: vi.fn().mockResolvedValue({ count: naoLidas, error: null }) };
  vi.mocked(supabase.from).mockReturnValue({
    select: vi.fn((_colunas: string, opcoes?: { head?: boolean }) => (opcoes?.head ? contagem : lista)),
  } as never);
}

describe("SystemAlertsSection", () => {
  beforeEach(() => {
    vi.mocked(supabase.rpc).mockReset();
    vi.mocked(supabase.rpc).mockResolvedValue({ data: null, error: null } as never);
    montarAlertas();
  });

  it("anuncia a contagem de não lidas contada na tabela, sem a RPC fechada para o usuário", async () => {
    const { SystemAlertsSection } = await import("@/components/notifications/SystemAlertsSection");
    renderWithProviders(<SystemAlertsSection />);

    expect(await screen.findByText("2 não lidas")).toBeInTheDocument();
    expect(await screen.findByText("Pedido 123 em produção")).toBeInTheDocument();
    expect(supabase.rpc).not.toHaveBeenCalledWith("get_unread_count");
  });

  it("marca uma notificação pela RPC mark_notification_read com o id correto", async () => {
    const { SystemAlertsSection } = await import("@/components/notifications/SystemAlertsSection");
    renderWithProviders(<SystemAlertsSection />);

    await userEvent.click(await screen.findByRole("button", { name: "Marcar como lida" }));

    await waitFor(() =>
      expect(supabase.rpc).toHaveBeenCalledWith("mark_notification_read", { p_notification_id: "n-1" }),
    );
  });

  it("marca todas as notificações pela RPC mark_all_notifications_read", async () => {
    const { SystemAlertsSection } = await import("@/components/notifications/SystemAlertsSection");
    renderWithProviders(<SystemAlertsSection />);

    const botao = await screen.findByRole("button", { name: /Marcar alertas como lidos/ });
    await waitFor(() => expect(botao).toBeEnabled());
    await userEvent.click(botao);

    await waitFor(() => expect(supabase.rpc).toHaveBeenCalledWith("mark_all_notifications_read"));
  });

  it("mantém o botão de marcar todas desativado quando não há não lidas", async () => {
    montarAlertas(0);
    const { SystemAlertsSection } = await import("@/components/notifications/SystemAlertsSection");
    renderWithProviders(<SystemAlertsSection />);

    const botao = await screen.findByRole("button", { name: /Marcar alertas como lidos/ });
    expect(botao).toBeDisabled();
  });
});
