import { motion } from "framer-motion";
import { toast } from "sonner";
import { Send, Loader2, Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect, useRef, useState, type KeyboardEvent, type MutableRefObject, type RefObject } from "react";
import {
  isWebSpeechSupported,
  startWebSpeech,
  stopWebSpeech,
} from "@/hooks/voice/webSpeechFallback";
import { CommitStrategy, useScribe } from "@elevenlabs/react";
import { getScribeToken } from "@/hooks/voice/scribeTokenCache";
import { logger } from "@/lib/logger";

interface ChatInputBarProps {
  input: string;
  setInput: (v: string) => void;
  isLoading: boolean;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  isFromVoiceRef: MutableRefObject<boolean>;
  onKeyDown: (e: KeyboardEvent) => void;
  onSend: () => void;
  onStopGenerating: () => void;
  setIsFromVoice: (v: boolean) => void;
}

export function ChatInputBar({
  input, setInput, isLoading, inputRef, isFromVoiceRef,
  onKeyDown, onSend, onStopGenerating, setIsFromVoice,
}: ChatInputBarProps) {
  // O envio automático depois do ditado é agendado com setTimeout; sem guardar o
  // id, o timer sobrevivia ao desmonte e disparava `document.querySelector` num
  // DOM que não existe mais (clique fantasma no envio; no Vitest, erro não
  // tratado `document is not defined` que reprovava a suíte inteira).
  const envioPorVozRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Ao fechar o Flow ou desmontar a barra, o microfone precisa parar — antes
  // o reconhecimento seguia aberto sem ninguém escutando o resultado.
  useEffect(
    () => () => {
      stopWebSpeech();
      if (envioPorVozRef.current !== null) {
        clearTimeout(envioPorVozRef.current);
        envioPorVozRef.current = null;
      }
    },
    [],
  );

  // ADM-56: o ditado do Flow usava só a Web Speech API — a transcrição do
  // navegador, sem pontuação e pior que a do agente de voz. Agora tenta o
  // ElevenLabs Scribe (o mesmo do agente) e cai para a Web Speech quando ele
  // falha. O commit do Scribe fecha a sessão sozinho, então a escuta é de uso
  // único: microfone aberto sem ninguém ouvindo não pode ficar.
  const [ouvindoPeloScribe, setOuvindoPeloScribe] = useState(false);

  const enviarTextoPorVoz = (texto: string) => {
    setInput(texto);
    isFromVoiceRef.current = true;
    setIsFromVoice(true);
    if (envioPorVozRef.current !== null) clearTimeout(envioPorVozRef.current);
    envioPorVozRef.current = setTimeout(() => {
      envioPorVozRef.current = null;
      const sendBtn = document.querySelector('[data-oracle-send]') as HTMLButtonElement | null;
      sendBtn?.click();
    }, 100);
  };

  const scribe = useScribe({
    onPartialTranscript: (data: { text: string }) => setInput(data.text),
    onCommittedTranscript: (data: { text: string }) => {
      setOuvindoPeloScribe(false);
      if (data.text.trim()) enviarTextoPorVoz(data.text.trim());
    },
    onError: () => {
      // Falha do Scribe não pode deixar o usuário sem ditado.
      setOuvindoPeloScribe(false);
      iniciarWebSpeech();
    },
  });

  const iniciarWebSpeech = () => {
    if (isWebSpeechSupported() === false) {
      toast.error("Seu navegador não suporta reconhecimento de voz");
      return;
    }

    toast.info("🎙️ Ouvindo… fale agora", { duration: 3000 });
    startWebSpeech({
      onSessionStarted: () => {},
      onPartialTranscript: (texto) => setInput(texto),
      onCommittedTranscript: (texto) => enviarTextoPorVoz(texto),
      onError: (erro) => {
        // Permissão negada, rede ou falta de fala chegam com a causa real.
        toast.error("Não foi possível captar o áudio", { description: erro.message });
      },
      onDisconnect: () => {},
    });
  };

  const handleVoiceInput = async () => {
    stopWebSpeech();
    if (scribe.isConnected) {
      scribe.disconnect();
      setOuvindoPeloScribe(false);
      return;
    }

    toast.info("🎙️ Ouvindo… fale agora", { duration: 3000 });
    try {
      const token = await getScribeToken();
      await scribe.connect({
        token,
        microphone: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        commitStrategy: CommitStrategy.VAD,
      });
      setOuvindoPeloScribe(true);
    } catch (erro) {
      logger.log("[Flow] Scribe indisponível, usando Web Speech", erro);
      setOuvindoPeloScribe(false);
      iniciarWebSpeech();
    }
  };

  return (
    <div className="px-4 py-3 border-t border-border/20 flex-shrink-0">
      {isLoading && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex justify-center mb-2">
          <button onClick={onStopGenerating}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-medium border border-border/50 bg-background hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-all">
            <Square className="h-3 w-3 fill-current" />
            Parar de gerar
          </button>
        </motion.div>
      )}
      <div className="flex gap-2 items-end">
        <textarea ref={inputRef as RefObject<HTMLTextAreaElement>} value={input}
          onChange={e => { setInput(e.target.value); e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px"; }}
          onKeyDown={onKeyDown} placeholder="Pergunte ao Flow…" disabled={isLoading} rows={1}
          className="flex-1 min-h-[40px] max-h-[120px] rounded-xl border border-border/30 bg-muted/20 text-sm px-3 py-2.5 resize-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/20 focus-visible:border-primary/25 transition-all placeholder:text-muted-foreground/40 disabled:opacity-50" />
        {!input.trim() && !isLoading && (
          <Button variant="ghost" size="icon" onClick={handleVoiceInput} aria-label="Entrada por voz"
            aria-pressed={ouvindoPeloScribe}
            className={`h-10 w-10 rounded-xl shrink-0 hover:bg-primary/10 ${ouvindoPeloScribe ? "text-primary bg-primary/10 animate-pulse" : "text-muted-foreground hover:text-primary"}`}>
            <Mic className="h-5 w-5" />
          </Button>
        )}
        <Button data-oracle-send onClick={onSend} disabled={!input.trim() || isLoading} size="icon" aria-label="Enviar mensagem"
          className="h-10 w-10 rounded-xl shrink-0">
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </div>
      <p className="text-[10px] text-muted-foreground/30 text-center mt-1.5 select-none">
        Shift+Enter para nova linha · Flow - Assistente Pessoal
      </p>
    </div>
  );
}
