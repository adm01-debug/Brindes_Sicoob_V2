/**
 * useExpertChatTts — TTS playback logic extracted from useExpertChat
 */
import { useState, useRef, useCallback } from "react";
import { toast } from "sonner";
import { playTtsAudio } from "@/hooks/voice/playTtsAudio";
import { isSpeechSynthesisSupported, speakWithBrowser } from "@/hooks/voice/speechSynthesisFallback";

/** Ordem de tentativa: ElevenLabs primeiro, voz do navegador depois. */
type MotorTts = "elevenlabs" | "navegador";

interface FalhaTts extends Error {
  ttsFailure?: "server" | "autoplay" | "playback";
}

export function useExpertChatTts() {
  const [playingTtsId, setPlayingTtsId] = useState<string | null>(null);
  const [pausedTtsId, setPausedTtsId] = useState<string | null>(null);
  const [loadingTtsId, setLoadingTtsId] = useState<string | null>(null);
  const [ttsErrorId, setTtsErrorId] = useState<string | null>(null);
  const ttsStopRef = useRef<(() => void) | null>(null);
  const ttsPauseRef = useRef<(() => void) | null>(null);
  const ttsResumeRef = useRef<(() => void) | null>(null);
  const motorRef = useRef<MotorTts>("elevenlabs");

  const limparMotores = useCallback(() => {
    ttsStopRef.current = null; ttsPauseRef.current = null; ttsResumeRef.current = null;
  }, []);

  const tocarComElevenLabs = useCallback(async (text: string, onStart: () => void) => {
    motorRef.current = "elevenlabs";
    const { promise, stop, pause, resume } = playTtsAudio(text, { onStart });
    ttsStopRef.current = stop; ttsPauseRef.current = pause; ttsResumeRef.current = resume;
    await promise;
  }, []);

  const tocarComNavegador = useCallback(async (text: string, onStart: () => void) => {
    motorRef.current = "navegador";
    const { promise, stop, pause, resume } = speakWithBrowser(text, { onStart });
    ttsStopRef.current = stop; ttsPauseRef.current = pause; ttsResumeRef.current = resume;
    await promise;
  }, []);

  const relatarFalhaTts = useCallback((messageId: string, erro: unknown) => {
    const falha = erro as FalhaTts;
    setTtsErrorId(messageId);
    if (falha?.ttsFailure === "autoplay") {
      toast.error("O navegador bloqueou a reprodução", { description: "Toque no botão de novo para liberar o áudio." });
    } else if (falha?.ttsFailure === "server") {
      toast.error("Narração indisponível", { description: "O serviço de voz não respondeu e este navegador não tem voz própria." });
    } else {
      toast.error("Não foi possível reproduzir o áudio", { description: falha?.message ?? "Tente novamente em instantes." });
    }
  }, []);

  const handlePlayTts = useCallback(async (messageId: string, text: string) => {
    if (pausedTtsId === messageId && ttsResumeRef.current) {
      ttsResumeRef.current(); setPausedTtsId(null); setPlayingTtsId(messageId); return;
    }
    if (ttsStopRef.current) {
      ttsStopRef.current(); limparMotores();
      if (playingTtsId === messageId) { setPlayingTtsId(null); setPausedTtsId(null); return; }
    }
    setPausedTtsId(null); setLoadingTtsId(messageId); setTtsErrorId(null);
    const onStart = () => { setLoadingTtsId(null); setPlayingTtsId(messageId); };
    try {
      try {
        await tocarComElevenLabs(text, onStart);
      } catch (erro) {
        // ADM-55: falha do servidor de voz não é bloqueio do navegador — cai
        // para a voz do dispositivo. Só autoplay barrado pede novo toque.
        const falha = erro as FalhaTts;
        if (falha?.ttsFailure !== "server" || !isSpeechSynthesisSupported()) throw falha;
        setLoadingTtsId(messageId);
        await tocarComNavegador(text, onStart);
        toast.info("Áudio pela voz do navegador", {
          description: "A narração premium está indisponível agora; a resposta foi lida pela voz do dispositivo.",
        });
      }
    } catch (erro) {
      relatarFalhaTts(messageId, erro);
    } finally {
      setPlayingTtsId(null); setPausedTtsId(null); setLoadingTtsId(null);
      limparMotores();
    }
  }, [playingTtsId, pausedTtsId, tocarComElevenLabs, tocarComNavegador, relatarFalhaTts, limparMotores]);

  const handlePauseTts = useCallback((messageId: string) => {
    if (ttsPauseRef.current && playingTtsId === messageId) {
      ttsPauseRef.current(); setPlayingTtsId(null); setPausedTtsId(messageId);
    }
  }, [playingTtsId]);

  const stopTts = useCallback(() => {
    if (ttsStopRef.current) { ttsStopRef.current(); limparMotores(); }
    setPlayingTtsId(null); setPausedTtsId(null);
  }, [limparMotores]);

  return {
    playingTtsId, pausedTtsId, loadingTtsId, ttsErrorId,
    handlePlayTts, handlePauseTts, stopTts,
  };
}
