import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { toast } from "sonner";

const mockPlayTtsAudio = vi.fn();
vi.mock("@/hooks/voice/playTtsAudio", () => ({
  playTtsAudio: (...args: unknown[]) => mockPlayTtsAudio(...args),
}));

vi.mock("sonner", () => ({ toast: { error: vi.fn(), info: vi.fn(), success: vi.fn() } }));

const mockToast = vi.mocked(toast);

import { useExpertChatTts } from "@/components/expert/chat/useExpertChatTts";

function falha(tipo: "server" | "autoplay" | "playback") {
  return Object.assign(new Error(`falha ${tipo}`), { ttsFailure: tipo });
}

describe("useExpertChatTts — fallback de voz (ADM-55)", () => {
  const speak = vi.fn();

  beforeEach(() => {
    mockPlayTtsAudio.mockReset();
    mockToast.error.mockReset();
    mockToast.info.mockReset();
    speak.mockReset();
    // jsdom não tem speechSynthesis: montamos um mínimo controlável.
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      // Fala de verdade: dispara onstart/onend para o hook resolver a promise.
      value: {
        speak: (u: { onstart?: () => void; onend?: () => void }) => {
          speak(u);
          u.onstart?.();
          setTimeout(() => u.onend?.(), 0);
        },
        cancel: vi.fn(),
        pause: vi.fn(),
        resume: vi.fn(),
        paused: false,
        getVoices: () => [],
      },
    });
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      configurable: true,
      value: class {
        text: string;
        lang = "";
        rate = 1;
        voice: unknown = null;
        onstart: (() => void) | null = null;
        onend: (() => void) | null = null;
        onerror: ((e: unknown) => void) | null = null;
        constructor(text: string) {
          this.text = text;
        }
      },
    });
  });

  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).speechSynthesis;
  });

  it("falha de servidor cai para a voz do navegador sem acusar o navegador", async () => {
    mockPlayTtsAudio.mockImplementation(() => ({
      promise: Promise.reject(falha("server")),
      stop: vi.fn(), pause: vi.fn(), resume: vi.fn(), isPaused: () => false,
    }));

    const { result } = renderHook(() => useExpertChatTts());
    await act(async () => {
      await result.current.handlePlayTts("m1", "resposta do especialista");
    });

    expect(speak).toHaveBeenCalledTimes(1);
    expect(mockToast.info).toHaveBeenCalledWith(
      "Áudio pela voz do navegador",
      expect.objectContaining({ description: expect.stringContaining("premium") }),
    );
    expect(mockToast.error).not.toHaveBeenCalled();
    expect(result.current.ttsErrorId).toBeNull();
  });

  it("autoplay bloqueado pede novo toque em vez de cair para o navegador", async () => {
    mockPlayTtsAudio.mockImplementation(() => ({
      promise: Promise.reject(falha("autoplay")),
      stop: vi.fn(), pause: vi.fn(), resume: vi.fn(), isPaused: () => false,
    }));

    const { result } = renderHook(() => useExpertChatTts());
    await act(async () => {
      await result.current.handlePlayTts("m2", "texto");
    });

    expect(speak).not.toHaveBeenCalled();
    expect(mockToast.error).toHaveBeenCalledWith(
      "O navegador bloqueou a reprodução",
      expect.objectContaining({ description: expect.stringContaining("Toque") }),
    );
    expect(result.current.ttsErrorId).toBe("m2");
  });

  it("sucesso na ElevenLabs não aciona a voz do navegador", async () => {
    mockPlayTtsAudio.mockImplementation((_text: string, opts: { onStart?: () => void }) => {
      opts?.onStart?.();
      return { promise: Promise.resolve(), stop: vi.fn(), pause: vi.fn(), resume: vi.fn(), isPaused: () => false };
    });

    const { result } = renderHook(() => useExpertChatTts());
    await act(async () => {
      await result.current.handlePlayTts("m3", "texto");
    });

    expect(speak).not.toHaveBeenCalled();
    expect(mockToast.error).not.toHaveBeenCalled();
    expect(mockToast.info).not.toHaveBeenCalled();
  });
});
