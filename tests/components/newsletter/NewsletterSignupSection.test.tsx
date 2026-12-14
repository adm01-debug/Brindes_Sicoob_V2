import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NewsletterSignupSection } from "@/components/newsletter/NewsletterSignupSection";

const insertMock = vi.fn();
const featureMock = vi.fn(() => true);

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ insert: insertMock }) },
}));

vi.mock("@/contexts/SystemFeaturesContext", () => ({
  useSystemFeature: () => featureMock(),
}));

describe("NewsletterSignupSection", () => {
  beforeEach(() => {
    insertMock.mockReset();
    featureMock.mockReturnValue(true);
  });

  it("nao aparece quando o modulo de newsletter esta desligado", () => {
    featureMock.mockReturnValue(false);
    const { container } = render(<NewsletterSignupSection />);
    expect(container).toBeEmptyDOMElement();
  });

  it("grava o e-mail normalizado com origem 'site'", async () => {
    insertMock.mockResolvedValue({ error: null });
    render(<NewsletterSignupSection />);

    await userEvent.type(screen.getByLabelText("E-mail"), "  Cliente@Exemplo.COM ");
    await userEvent.click(screen.getByRole("button", { name: /quero receber/i }));

    await waitFor(() => expect(insertMock).toHaveBeenCalledTimes(1));
    expect(insertMock).toHaveBeenCalledWith({
      email: "cliente@exemplo.com",
      full_name: null,
      source: "site",
      is_active: true,
    });
    expect(await screen.findByRole("status")).toHaveTextContent(/inscricao confirmada/i);
  });

  it("trata e-mail duplicado como reinscricao, nao como falha", async () => {
    insertMock.mockResolvedValue({ error: { code: "23505", message: "duplicate key" } });
    render(<NewsletterSignupSection />);

    await userEvent.type(screen.getByLabelText("E-mail"), "cliente@exemplo.com");
    await userEvent.click(screen.getByRole("button", { name: /quero receber/i }));

    expect(await screen.findByRole("status")).toHaveTextContent(/ja esta na nossa lista/i);
  });

  it("mostra erro em falha desconhecida", async () => {
    insertMock.mockResolvedValue({ error: { code: "500", message: "boom" } });
    render(<NewsletterSignupSection />);

    await userEvent.type(screen.getByLabelText("E-mail"), "cliente@exemplo.com");
    await userEvent.click(screen.getByRole("button", { name: /quero receber/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/nao foi possivel/i);
  });
});
