import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  getSupabaseFunctionUrl: () => "https://supabase.test/functions/v1/expert-chat",
  supabasePublishableKey: "chave-publica-teste",
  supabase: { auth: { getSession: mocks.getSession } },
}));
vi.mock("sonner", () => ({
  toast: { error: mocks.toastError },
}));

import { AIMockupAssistant } from "@/components/ai/AIMockupAssistant";

const MENSAGEM_ASSISTENTE = "Recomendo centralizar a marca.";

describe("AIMockupAssistant", () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, "scrollTo", {
      configurable: true,
      value: vi.fn(),
    });
    mocks.getSession.mockReset().mockResolvedValue({
      data: { session: { access_token: "token-teste" } },
    });
    mocks.toastError.mockReset();
    // `expert-chat` responde em SSE: o client lê o corpo como stream.
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          `data: ${JSON.stringify({ choices: [{ delta: { content: MENSAGEM_ASSISTENTE } }] })}\n\ndata: [DONE]\n\n`,
          { status: 200, headers: { "content-type": "text/event-stream" } },
        ),
      ),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("preserva a conversa ao fechar e reabrir o painel", async () => {
    const user = userEvent.setup();
    render(<AIMockupAssistant productName="Caneca Sicoob" techniqueName="Laser" />);

    await user.click(screen.getByRole("button", { name: "Abrir Matheus, assistente de layouts" }));
    await user.type(screen.getByRole("textbox", { name: "Mensagem para o assistente" }), "Como posicionar a marca?");
    await user.click(screen.getByRole("button", { name: "Enviar mensagem" }));

    const userMessage = await screen.findByText("Como posicionar a marca?");
    const assistantMessage = await screen.findByText(MENSAGEM_ASSISTENTE);
    const conversationLog = screen.getByRole("log");

    await user.click(screen.getByRole("button", { name: "Fechar" }));

    expect(userMessage).toBeInTheDocument();
    expect(assistantMessage).toBeInTheDocument();
    expect(screen.getByTestId("assistant-panel").className).toContain("hidden");

    await user.click(screen.getByRole("button", { name: "Abrir Matheus, assistente de layouts" }));

    expect(userMessage).toBeVisible();
    expect(assistantMessage).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Mensagem para o assistente" })).toHaveValue("");
  });

  it("reinicia a conversa quando o produto ou a técnica muda", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <AIMockupAssistant productName="Caneca Sicoob" techniqueName="Laser" />,
    );

    await user.click(screen.getByRole("button", { name: "Abrir Matheus, assistente de layouts" }));
    await user.type(
      screen.getByRole("textbox", { name: "Mensagem para o assistente" }),
      "Como posicionar a marca?",
    );
    await user.click(screen.getByRole("button", { name: "Enviar mensagem" }));
    await screen.findByText(MENSAGEM_ASSISTENTE);
    await user.click(screen.getByRole("button", { name: "Fechar" }));

    rerender(<AIMockupAssistant productName="Garrafa Sicoob" techniqueName="Silk" />);
    await user.click(screen.getByRole("button", { name: "Abrir Matheus, assistente de layouts" }));

    expect(screen.queryByText("Como posicionar a marca?")).toBeNull();
    expect(screen.queryByText(MENSAGEM_ASSISTENTE)).toBeNull();
    expect(screen.getByText(/Olá! Sou o Matheus, seu expert em layouts/)).toBeVisible();
  });
});
