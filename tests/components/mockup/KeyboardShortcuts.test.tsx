import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useKeyboardShortcuts } from "@/components/mockup/KeyboardShortcuts";

vi.mock("sonner", () => ({ toast: { info: vi.fn(), warning: vi.fn() } }));

function setup(overrides: Record<string, unknown> = {}) {
  const props = {
    onGenerate: vi.fn(),
    onReset: vi.fn(),
    onDownload: vi.fn(),
    canGenerate: true,
    canDownload: true,
    isLoading: false,
    ...overrides,
  };
  renderHook(() => useKeyboardShortcuts(props));
  return props;
}

function press(init: KeyboardEventInit) {
  const ev = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  document.dispatchEvent(ev);
  return ev;
}

describe("useKeyboardShortcuts (FE-171)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("dispara geracao com Ctrl+Enter", () => {
    const p = setup();
    press({ key: "Enter", ctrlKey: true });
    expect(p.onGenerate).toHaveBeenCalledTimes(1);
  });

  it("dispara download com CapsLock ligado, quando event.key vem maiusculo", () => {
    const p = setup();
    press({ key: "D", ctrlKey: true });
    expect(p.onDownload).toHaveBeenCalledTimes(1);
  });

  it("nao intercepta Ctrl+Shift+R, que e o reload forcado do navegador", () => {
    const p = setup();
    const ev = press({ key: "R", ctrlKey: true, shiftKey: true });
    expect(p.onReset).not.toHaveBeenCalled();
    expect(ev.defaultPrevented).toBe(false);
  });

  it("limpa o formulario com Ctrl+R puro", () => {
    const p = setup();
    press({ key: "r", ctrlKey: true });
    expect(p.onReset).toHaveBeenCalledTimes(1);
  });

  it("nao rouba tecla quando o foco esta em campo de texto", () => {
    const p = setup();
    const input = document.createElement("input");
    document.body.appendChild(input);
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true }));
    expect(p.onGenerate).not.toHaveBeenCalled();
    input.remove();
  });
});
