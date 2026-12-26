# ADM-30 — Consumo e cota de IA não cobre todas as funções

- Origem: Dev tools, telemetria e IA (administração) (Admin, BI e IA)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: M
- Impacto no negocio: o gasto de IA aparece menor do que é, e a cota por papel pode ser contornada.

## Estado real conferido

RESOLVIDO (2026-12-28: voz entrou no funil; texto/visão já estava)

## O que falta (auditoria)

passar todas as chamadas de IA e voz pelo wrapper de cota e registro.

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

## Verificação 2026-12-28

A auditoria dizia *"passar todas as chamadas de IA e voz pelo wrapper de cota e
registro"*. O texto/visão estava coberto: 17 edges chamam a IA por
`callAiWithTracking`/`callAiWithFallback` e nenhuma faz `fetch` direto a provedor
(`grep` por `fetch(` para openai/anthropic/generativelanguage/gateway fora de
`_shared`: zero).

O que faltava era **voz**: `supabase/functions/elevenlabs-tts/index.ts` chamava a
ElevenLabs (cobrança por caractere) direto, sem reserva de cota e sem gravar em
`ai_usage_logs`. Qualquer usuário autenticado sintetizava até 5.000 caracteres por
requisição, 30/min, sem limite de mês e sem custo rastreado.

Implementado:

- `elevenlabs-tts/index.ts` — `acquireAiQuota(userId, 'elevenlabs-tts', ...)`
  **antes** da chamada ao provedor; cota esgotada responde 429 sem sintetizar
  (falha fechada, igual ao resto do funil); `logAiUsage` grava o consumo real em
  `metadata.input_chars` (é como a ElevenLabs cobra) e registra a falha do
  provedor com o `release_log_id` da reserva.
- O front não quebra: `playTtsAudio.ts:120-127` marca `ttsFailure: "server"` em
  qualquer resposta não-ok e o chamador cai para a voz do navegador.

Verificação executada:

- `npx vitest run tests/edge-functions/tts-na-cota-de-ia.test.ts` → **5/5**.
  Rodado também contra a versão anterior da edge: **5/5 falham**.
- `deno check supabase/functions/elevenlabs-tts/index.ts` → compila.

NÃO VERIFICADO: não há `ELEVENLABS_API_KEY` nesta sessão, então a chamada real ao
provedor e o registro em `ai_usage_logs` não foram exercitados; o teste é de
contrato sobre o código.

## Estado final

- RESOLVIDO (código + teste de contrato). O consumo passa a aparecer em
  `ai_usage_logs` com `function_name = 'elevenlabs-tts'`.
