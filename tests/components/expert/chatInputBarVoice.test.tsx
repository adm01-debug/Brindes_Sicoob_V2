import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), info: vi.fn(), success: vi.fn() } }));

const mockToast = vi.mocked(toast);

function instalarSpeechRecognition() {
  class SpeechRecognitionFake {
    lang = "pt-BR";
    interimResults = true;
    maxAlternatives = 1;
    continuous = true;
    onstart: (() => void) | null = null;
    onresult: ((e: unknown) => void) | null = null;
    onerror: ((e: { error: string }) => void) | null = null;
    onend: (() => void) | null = null;
    static ultima: SpeechRecognitionFake | null = null;

    constructor() {
      SpeechRecognitionFake.ultima = this;
    }
    start() {
      this.onstart?.();
    }
    stop() {
      this.onend?.();
    }
    emitir(texto: string) {
      const alternativa = { transcript: texto };
      const resultado = Object.assign([alternativa], { isFinal: true, length: 1 });
      this.onresult?.({ resultIndex: 0, results: Object.assign([resultado], { length: 1 }) });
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
  const isFromVoiceRef = { current: false };
  render(
    <ChatInputBar
      input=""
      setInput={setInput}
      isLoading={false}
      inputRef={{ current: null }}
      isFromVoiceRef={isFromVoiceRef}
      onKeyDown={() => {}}
      onSend={vi.fn()}
      onStopGenerating={vi.fn()}
      setIsFromVoice={setIsFromVoice}
    />,
  );
  return { setInput, setIsFromVoice, isFromVoiceRef };
}

describe("ChatInputBar — microfone do Flow (ADM-56)", () => {
  let Fake: ReturnType<typeof instalarSpeechRecognition>;

  beforeEach(() => {
    mockToast.error.mockReset();
    mockToast.info.mockReset();
    Fake = instalarSpeechRecognition();
    stopWebSpeech();
  });

  afterEach(() => {
    delete (window as unknown as Record<string, unknown>).SpeechRecognition;
    stopWebSpeech();
  });

  it("transcrição concluída marca a pergunta como vinda de voz", async () => {
    const { setInput, setIsFromVoice, isFromVoiceRef } = montarBarra();
    await userEvent.click(screen.getByLabelText("Entrada por voz"));

    const reconhecedor = Fake.ultima;
    expect(reconhecedor).not.toBeNull();
    reconhecedor!.emitir("quanto gastei este mês");

    await waitFor(() => expect(setInput).toHaveBeenCalledWith("quanto gastei este mês"));
    // O helper compartilhado agrega resultados finais num debounce de 600ms.
    await waitFor(
      () => {
        expect(setIsFromVoice).toHaveBeenCalledWith(true);
        expect(isFromVoiceRef.current).toBe(true);
      },
      { timeout: 2000 },
    );
  });

  it("permissão negada mostra a causa real, não um erro genérico", async () => {
    montarBarra();
    await userEvent.click(screen.getByLabelText("Entrada por voz"));
    Fake.ultima!.onerror?.({ error: "not-allowed" });

    await waitFor(() =>
      expect(mockToast.error).toHaveBeenCalledWith("Não foi possível captar o áudio", {
        description: "Permissão do microfone negada.",
      }),
    );
  });

  it("sem suporte no navegador o erro é dito na hora", async () => {
    delete (window as unknown as Record<string, unknown>).SpeechRecognition;
    montarBarra();
    await userEvent.click(screen.getByLabelText("Entrada por voz"));
    expect(mockToast.error).toHaveBeenCalledWith("Seu navegador não suporta reconhecimento de voz");
  });
});
