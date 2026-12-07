import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  maybeSingle: vi.fn(),
  signInWithOAuth: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: mocks.maybeSingle }),
      }),
    }),
    auth: { signInWithOAuth: mocks.signInWithOAuth },
  },
}));

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { GoogleLoginButton } from "@/components/auth/GoogleLoginButton";

describe("GoogleLoginButton (FE-160)", () => {
  beforeEach(() => {
    mocks.maybeSingle.mockReset();
    mocks.signInWithOAuth.mockReset();
  });

  it("fica oculto quando o administrador não ligou o login corporativo", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: { value: false }, error: null });
    const { container } = render(<GoogleLoginButton />);
    await waitFor(() => expect(mocks.maybeSingle).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it("fica oculto quando a configuração não pode ser lida", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: null, error: { message: "negado" } });
    const { container } = render(<GoogleLoginButton />);
    await waitFor(() => expect(mocks.maybeSingle).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it("aparece e abre o fluxo OAuth com retorno para /sso/callback", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: { value: true }, error: null });
    mocks.signInWithOAuth.mockResolvedValue({ error: null });
    render(<GoogleLoginButton />);

    const botao = await screen.findByTestId("login-corporate-button");
    expect(botao).toHaveTextContent("Entrar com Google");

    await userEvent.click(botao);

    expect(mocks.signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/sso/callback` },
    });
  });
});