/**
 * ADM-55: fallback de síntese de voz do próprio navegador (`speechSynthesis`).
 *
 * Antes, qualquer falha da `elevenlabs-tts` (crédito esgotado, chave ausente,
 * 5xx) virava "o navegador bloqueou a reprodução" — mensagem errada que
 * mandava o usuário tentar de novo sem chance de sucesso. Agora o texto é
 * lido em voz alta pela voz nativa, que não depende de nenhuma API paga.
 */
import { logger } from "@/lib/logger";

export interface SpeechSynthesisOptions {
  lang?: string;
  rate?: number;
  onStart?: () => void;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance === "function";
}

/** Prefere uma voz pt-BR; se não houver, usa o default do sistema. */
function escolherVoz(lang: string): SpeechSynthesisVoice | null {
  const vozes = window.speechSynthesis.getVoices();
  if (!vozes || vozes.length === 0) return null;
  return vozes.find((voz) => voz.lang?.toLowerCase().startsWith(lang.toLowerCase())) ?? null;
}

/**
 * Lê o texto com a voz do navegador. Devolve o mesmo contrato de
 * `playTtsAudio` para o consumidor tratar os dois motores igual.
 * Rejeita quando não há suporte ou quando a síntese é interrompida por erro.
 */
export function speakWithBrowser(
  text: string,
  options: SpeechSynthesisOptions = {},
): { promise: Promise<void>; stop: () => void; pause: () => void; resume: () => void; isPaused: () => boolean } {
  const lang = options.lang ?? "pt-BR";
  let utterance: SpeechSynthesisUtterance | null = null;
  let cancelled = false;

  const stop = () => {
    cancelled = true;
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* ambientes sem speechSynthesis caem no catch de construção abaixo */
    }
  };

  const pause = () => {
    try {
      window.speechSynthesis.pause();
    } catch {
      /* noop */
    }
  };

  const resume = () => {
    try {
      window.speechSynthesis.resume();
    } catch {
      /* noop */
    }
  };

  const isPaused = () => {
    try {
      return window.speechSynthesis.paused;
    } catch {
      return false;
    }
  };

  const promise = new Promise<void>((resolve, reject) => {
    if (!isSpeechSynthesisSupported()) {
      reject(new Error("speechSynthesis indisponível neste navegador"));
      return;
    }

    try {
      utterance = new SpeechSynthesisUtterance(text);
    } catch (erro) {
      reject(erro instanceof Error ? erro : new Error(String(erro)));
      return;
    }

    utterance.lang = lang;
    if (typeof options.rate === "number") utterance.rate = options.rate;

    const voz = escolherVoz(lang);
    if (voz) utterance.voice = voz;

    utterance.onstart = () => options.onStart?.();
    utterance.onend = () => {
      if (cancelled) {
        reject(new Error("speechSynthesis cancelado"));
        return;
      }
      resolve();
    };
    utterance.onerror = (evento) => {
      const motivo = (evento as SpeechSynthesisErrorEvent)?.error ?? "erro";
      logger.warn("[TTS] speechSynthesis falhou:", motivo);
      reject(new Error(`speechSynthesis falhou: ${motivo}`));
    };

    try {
      window.speechSynthesis.speak(utterance);
    } catch (erro) {
      reject(erro instanceof Error ? erro : new Error(String(erro)));
    }
  });

  return { promise, stop, pause, resume, isPaused };
}
