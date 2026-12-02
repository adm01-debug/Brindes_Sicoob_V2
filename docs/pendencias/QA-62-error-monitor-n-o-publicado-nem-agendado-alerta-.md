# QA-62 — `error-monitor` não publicado nem agendado; alerta só dentro do app

- Origem: N. Observabilidade e alertas (Testes, CI e infraestrutura)
- Status auditoria: NAO_INICIADA | Prioridade: P1 | Esforco: M
- Impacto no negocio: um pico de erros em produção só é percebido quando o cliente reclama.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

decidir o monitor (função ou Sentry), agendar e enviar a canal externo.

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

- **Confirmado em 01/12/2026, com a causa que faltava.** Ping na produção:
  `error-monitor` responde **404** — não está publicada. Está na lista "só fonte, não publicadas"
  junto de `e2e-auth-test`, `qa-block-monitor` e `sicoob-seed-debug`.
- **Publicar sozinho não resolve, e esse é o ponto novo:** a função **não tem chamador nenhum**.
  `grep` por `error-monitor` em `src/`, `supabase/migrations/` e `scripts/` devolve só um comentário
  de migration (`20260916140000:18`). Não há botão na UI, não há `cron.schedule`, não há script.
- **E o jeito de chamar está fechado por desenho:** `supabase/functions/error-monitor/index.ts:20`
  exige `authorize(req, { requireRole: "supervisor", enforceServerSide: true })`, isto é, **JWT de
  supervisor**. O `pg_cron` deste projeto despacha com `x-sicoob-internal-secret`
  (`requireInternalService`), não com JWT de usuário — então agendar a função como ela está hoje
  não funcionaria.
- **Decisão que falta ao dono** (é produto/segurança, não correção): (a) dar entrada na UI de
  observabilidade do admin, mantendo o JWT de supervisor; ou (b) trocar a autorização para
  `requireInternalService`, entrar na allowlist de `deploy-sicoob-functions.yml` e ganhar
  `cron.schedule` como os outros 6 workers. A opção (b) é a que entrega alerta sem humano, e é a que
  conversa com DOC-32 / PLC-34 / QA-61 (Sentry e canais de alerta).
- O que **não** é problema: as outras funções de face para o usuário fora da allowlist de publicação
  estão no ar — `elevenlabs-tts`, `cnpj-lookup`, `generate-mockup`, `visual-search`,
  `comparison-price-watcher` e `secrets-manager` responderam 200 no mesmo ping.
