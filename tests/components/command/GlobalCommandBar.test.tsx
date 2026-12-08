/**
 * Tests for GlobalCommandBar (644 lines)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "../render-helpers";

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ isDev: false, isAdmin: false, roles: ["agente"] }),
}));

vi.mock("@/contexts/ThemeContext", () => ({
  useTheme: vi.fn().mockReturnValue({
    theme: "light",
    actualTheme: "light",
    setTheme: vi.fn(),
    toggleTheme: vi.fn(),
  }),
}));

describe("GlobalCommandBar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exports GlobalCommandBar component", async () => {
    const mod = await import("@/components/command/GlobalCommandBar");
    expect(mod.GlobalCommandBar).toBeDefined();
    expect(["function", "object"].includes(typeof mod.GlobalCommandBar)).toBe(true);
  });

  it("exports useCommandBar hook", async () => {
    const { useCommandBar } = await import("@/components/command/GlobalCommandBar");
    expect(typeof useCommandBar).toBe("function");
  });

  it("abre a barra global com Ctrl+K", async () => {
    const { GlobalCommandBar } = await import("@/components/command/GlobalCommandBar");
    renderWithProviders(<GlobalCommandBar />);

    fireEvent.keyDown(document, { key: "k", ctrlKey: true });

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("mantém Ctrl+K exclusivo e reserva Ctrl+Shift+P para o spotlight", async () => {
    const [{ GlobalCommandBar }, { EnhancedSpotlight, EnhancedSpotlightTrigger }] = await Promise.all([
      import("@/components/command/GlobalCommandBar"),
      import("@/components/common/EnhancedSpotlight"),
    ]);
    renderWithProviders(
      <>
        <GlobalCommandBar />
        <EnhancedSpotlight />
        <EnhancedSpotlightTrigger />
      </>,
    );

    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Buscar ações, páginas, ferramentas...")).toBeNull();

    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.keyDown(document, { key: "p", ctrlKey: true, shiftKey: true });

    expect(
      await screen.findByPlaceholderText("Buscar ações, páginas, ferramentas..."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Buscar ações (Ctrl+Shift+P)" }));
    expect(
      await screen.findByPlaceholderText("Buscar ações, páginas, ferramentas..."),
    ).toBeInTheDocument();
  });

  it("não abre com Ctrl+K enquanto o foco está num campo de texto", async () => {
    // Em campo de texto a combinação pertence ao campo. É a guarda que
    // useFavoritesGlobalShortcuts, useKitWizardShortcuts e os atalhos do
    // mockup já aplicavam; só esta barra global não tinha.
    const { GlobalCommandBar } = await import("@/components/command/GlobalCommandBar");
    renderWithProviders(
      <>
        <input data-testid="campo" />
        <GlobalCommandBar />
      </>,
    );

    const campo = screen.getByTestId("campo");
    campo.focus();
    fireEvent.keyDown(campo, { key: "k", ctrlKey: true });

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("continua abrindo com Ctrl+K fora de campo de texto", async () => {
    const { GlobalCommandBar } = await import("@/components/command/GlobalCommandBar");
    renderWithProviders(<GlobalCommandBar />);

    fireEvent.keyDown(document.body, { key: "k", ctrlKey: true });

    expect(await screen.findByRole("dialog")).toBeTruthy();
  });
  it("os atalhos anunciados na folha de atalhos disparam a acao (FE-007)", async () => {
    // Antes so Ctrl+K respondia: Cmd/Ctrl+D, P, R, N, S e / apareciam na tela
    // e em /ajuda#atalhos mas nao faziam nada.
    const setTheme = vi.fn();
    const theme = await import("@/contexts/ThemeContext");
    vi.mocked(theme.useTheme).mockReturnValue({
      theme: "light",
      actualTheme: "light",
      setTheme,
      toggleTheme: vi.fn(),
    } as never);

    const { GlobalCommandBar } = await import("@/components/command/GlobalCommandBar");
    renderWithProviders(<GlobalCommandBar />);

    fireEvent.keyDown(document.body, { key: "d", ctrlKey: true });
    expect(setTheme).toHaveBeenCalledWith("dark");

    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    fireEvent.keyDown(document.body, { key: "p", ctrlKey: true });
    expect(print).toHaveBeenCalled();
    print.mockRestore();
  });

  it("atalho nao dispara enquanto o foco esta num campo de texto", async () => {
    const setTheme = vi.fn();
    const theme = await import("@/contexts/ThemeContext");
    vi.mocked(theme.useTheme).mockReturnValue({
      theme: "light",
      actualTheme: "light",
      setTheme,
      toggleTheme: vi.fn(),
    } as never);

    const { GlobalCommandBar } = await import("@/components/command/GlobalCommandBar");
    renderWithProviders(
      <>
        <input data-testid="campo-atalho" />
        <GlobalCommandBar />
      </>,
    );

    const campo = screen.getByTestId("campo-atalho");
    campo.focus();
    fireEvent.keyDown(campo, { key: "d", ctrlKey: true });
    expect(setTheme).not.toHaveBeenCalled();
  });
});