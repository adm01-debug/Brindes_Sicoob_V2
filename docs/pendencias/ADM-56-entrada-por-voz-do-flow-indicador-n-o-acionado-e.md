# ADM-56 — Entrada por voz do Flow: indicador não acionado e STT diferente do agente

- Origem: Flow (expert IA) e voz (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: a interface não indica que a pergunta veio por voz, e a qualidade de transcrição é inferior à do agente.

## Estado real conferido

Mapeando o que já existia:

- **Indicador** — `ChatInputBar.tsx` já chamava `isFromVoiceRef.current = true` e `setIsFromVoice(true)` na
  transcrição concluída; `ChatMessageList.tsx:162` já renderiza `<Mic/> via voz` no `TypingIndicator`. O
  setter real **estava** ligado (a ficha estava desatualizada nessa metade).
- **STT** — o ditado do Flow usava **somente** a Web Speech API do navegador
  (`handleVoiceInput` → `startWebSpeech`). O agente de voz (`useVoiceAgent.ts:326`) usa o **ElevenLabs
  Scribe** com `commitStrategy` por VAD e só cai na Web Speech quando o Scribe falha. Era essa a diferença
  de qualidade.

## O que falta (auditoria)

Nada — as duas metades foram fechadas nesta execução (a do indicador já estava feita; a do STT, feita agora).

## O que foi feito — `src/components/expert/chat/ChatInputBar.tsx`

- `useScribe({ onPartialTranscript, onCommittedTranscript, onError })` do `@elevenlabs/react`, o mesmo hook do
  agente de voz: parcial vai para o campo, commit envia a pergunta como vinda de voz.
- `handleVoiceInput` agora é `async`: se o Scribe já está conectado, **desliga** (o microfone aceso vira
  botão de parar); senão pede o token por `getScribeToken()` e conecta com
  `microphone: { echoCancellation, noiseSuppression, autoGainControl }` e `commitStrategy: CommitStrategy.VAD`.
- **Fallback preservado:** se o token falha (ou o Scribe dá erro), o fluxo cai em `iniciarWebSpeech()` — que é
  exatamente o comportamento anterior. Ninguém perde o ditado.
- **Indicador do microfone:** `aria-pressed={ouvindoPeloScribe}` e classe `text-primary bg-primary/10
  animate-pulse` enquanto escuta — antes o botão não mudava de estado.
- `enviarTextoPorVoz(texto)` centraliza o que as duas rotas fazem depois da transcrição (evita divergir).

## Evidência de verificação

- `tests/components/expert/chatInputBarVoice.test.tsx` — **4/4**, incluindo o caso novo
  "o ditado usa o Scribe do agente quando ele conecta": afirma `scribe.connect` chamado, `aria-pressed`
  ligado e que a Web Speech **não** é usada nessa rota.
- Prova negativa: forçando a exceção antes do `getScribeToken` (comportamento antigo), **1 falha** — o
  caso do Scribe. Restaurado → **6/6** em `tests/components/expert/` (2 arquivos).
- `tsc --noEmit` → limpo para o arquivo. `eslint` → 0 erros (só o aviso herdado `max-lines-per-function`).

## Residual

- O token do Scribe vem de `elevenlabs-scribe-token`; se a cota/chave da ElevenLabs estiver fora, o ditado
  continua funcionando pela Web Speech (fallback silencioso, logado).

## Estado final

- RESOLVIDO