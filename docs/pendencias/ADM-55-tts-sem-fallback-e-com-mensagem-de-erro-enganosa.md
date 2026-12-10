# ADM-55 — TTS sem fallback e com mensagem de erro enganosa

- Origem: Flow (expert IA) e voz (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: sem crédito ElevenLabs, o "ouvir resposta" do Flow some e a mensagem culpa o navegador.

## Estado real conferido

useExpertChatTts.ts distingue falha de servidor de autoplay bloqueado (campo ttsFailure) e cai para speechSynthesis do navegador (isSpeechSynthesisSupported/speakWithBrowser) quando a elevenlabs-tts falha; só autoplay barrado pede novo toque.

## O que falta (auditoria)

nada.

## Camadas afetadas

- 

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- NAO INICIADO
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): PR #549 'fix: TTS cai para a voz do navegador e diz a causa real do erro (ADM-55)' (commit 5b1b14b, 01/12/2026). src/components/expert/chat/useExpertChatTts.ts:7,13,47 importa speechSynthesisFallback, marca ttsFailure: 'server'|'autoplay'|'playback' e só pede novo toque quando é autoplay bloqueado.
