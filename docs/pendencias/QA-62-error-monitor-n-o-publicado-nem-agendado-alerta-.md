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

## Atualização 09/12/2026 — `qa-block-monitor` religado (fonte e tela; publicação com o dono)

- A lápide 410 saiu; a lógica real de `64c86e611` voltou com o defeito corrigido: o filtro
  `severity = 'critical'` nunca casava (produção só grava `ok`, `slow`, `very_slow` e `error`,
  medido em `query_telemetry`). Agora o bloco é `ERROR_SPIKE` (>= 10 `error` em 5 min, mesmo limite do
  `error-monitor`, que continua sendo quem avisa erro). `RLS_VIOLATION` e `TELEMETRY_OFFLINE` (> 10 min)
  seguem como antes.
- Cada verificação grava em `qa_block_monitor_runs` (migration `20261209110000`, leitura por
  `can_view_telemetry`). O card "Bloqueios de QA" em `/admin/telemetria` mostra a última verificação,
  o histórico e o botão "Verificar agora" (papel dev).
- **Medido em produção (somente leitura):** a última linha de `query_telemetry` é de 04/12/2026 20:47 UTC.
  A primeira verificação vai acusar `TELEMETRY_OFFLINE` de verdade; investigar por que a telemetria parou
  é tarefa separada.
- **Ainda é do dono:** publicar a edge (allowlist de `deploy-sicoob-functions.yml` e
  `requiredFunctions`), aplicar a migration (`apply-sicoob-migrations.yml`) e agendar o cron.
  Enquanto isso, `qa-block-monitor` está registrada como dívida conhecida em
  `.edge-allowlist-baseline.json` (a UI a invoca e ela ainda não tem caminho de publicação).
- Defeito vizinho, fora deste escopo: `error-monitor` insere em `workspace_notifications` a coluna
  `content`, que não existe (a tabela tem `message`), e avisa `role = 'admin'`; o aviso dele falharia ao gravar.

## Atualização 26/12/2026 (EDG-43)

O monitor passa a rodar em SQL (`record_error_monitor_run`, migration `20261226134300`, pendente de
aplicação), sem `error-monitor` nem `qa-block-monitor`: não há mais publicação nem cron de edge a fazer. O
aviso continua só dentro do app (canal externo segue em aberto). A regra "telemetria parada" não foi portada.
