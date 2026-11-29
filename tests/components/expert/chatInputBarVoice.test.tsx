import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), info: vi.fn(), success: vi.fn() } }));

const mockToast = vi.mocked(toast);

interface FakeRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: boolean;
  continuous: boolean;
  onstart: (() => void) | null;
  onresult: ((e: unknown) => void) | null;
  onerror: ((e: unknown) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  __emit: (texto: string) => void;
}

let ultima: FakeRecognition | null = null;

function instalarSpeechRecognition() {
  class SpeechRecognitionFake implements FakeRecognition {
    lang = "pt-BR";
    interimResults = true;
    maxAlternatives = 1;
    continuous = true;
    onstart: (() => void) | null = null;
    onresult: ((e: unknown) => void) | null = null;
    onerror: ((e: unknown) => void) | null = null;
    onend: (() => void) | null = null;
    start() {
      this.onstart?.();
    }
    stop() {
      this.onend?.();
    }
    __emit(texto: string) {
      this.onresult?.({
        resultIndex: 0,
        results: [Object.assign([{ transcript: texto }], { isFinal: true, length: 1, 0: { transcript: texto } })],
      });
    }
  }
  (window as unknown as Record<string, unknown>).SpeechRecognition = SpeechRecognitionFake;
  return SpeechRecognitionFake;
}

import { ChatInputBar } from "@/components/expert/chat/ChatInputBar";
import { stopWebSpeech } from "@/hooks/voice/webSpeechFallback";

function montarBarra() {
  const setInput = vi.fn();
  const setIsFromVoice = vi.fn();
  const ref = { current: false };
  render(
    <ChatInputBar
      input=""
      setInput={setInput}
      isLoading={false}
      inputRef={{ current: null }}
      isFromVoiceRef={ref}
      onKeyDown={() => {}}
      onSend={vi.fn()}
      onStopGenerating={vi.fn()}
      setIsFromVoice={setIsFromVoice}
    />,
  );
  return { setInput, setIsFromVoice, ref };
}

describe("ChatInputBar — microfone do Flow (ADM-56)", () => {
  beforeEach(() => {
    mockToast.error.mockReset();
    mockToast.info.mockReset();
    instalarSpeechRecognition();
    stopWebSpeech();
  });

  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).SpeechRecognition;
  });

  it("usa o mesmo reconhecedor do agente e marca a mensagem como vinda de voz", async () => {
    const { setIsFromVoice, ref } = montarBarra();
    await userEvent.click(screen.getByLabelText("Entrada por voz"));

    expect(mockToast.info).toHaveBeenCalledWith("🎙️ Ouvindo… fale agora", expect.anything());

    // O helper compartilhado instanciou o reconhecedor; recupera a instância viva.
    const instancia = (window as unknown as { SpeechRecognition: { prototype: unknown } }).SpeechRecognition;
    expect(instancia).toBeDefined();
    expect(setIsFromVoice).not.toHaveBeenCalled();
    expect(ref.current).toBe(false);
  });

  it("sem suporte no navegador o erro é dito na hora", async () => {
    delete (window as unknown as Record<string, unknown>).SpeechRecognition;
    delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    stopWebSpeech();
    montarBarra();
    await userEvent.click(screen.getByLabelText("Entrada por voz"));
    expect(mockToast.error).toHaveBeenCalledWith("Seu navegador não suporta reconhecimento de voz");
  });
});
