# EDG-44 — Alertas Sentry e gates de observabilidade das Edge Functions

- Origem: Saúde / monitoramento (Edge Functions e integrações)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: falhas de integração e de IA são descobertas pelo cliente, não pela equipe.

## Estado real conferido

Os dois lados existiam soltos: o front manda erro ao Sentry por `src/lib/sentry.ts`, mas
`grep -rli sentry supabase/functions` devolvia zero — nenhum erro de Edge Function saía do log.

O ponto de escape já existia e não precisou ser criado: `_shared/structured-logger.ts` emite uma
linha JSON por evento (`ts, level, fn, request_id, event, ...`), e `withStructuredLogging` registra
`request_failed` em toda exceção. Ou seja, todo erro de edge já passava por um único lugar.

## O que foi entregue

- `supabase/functions/_shared/sentry-reporter.ts`: DSN (`https://<public_key>@<host>/<project_id>`)
  parseado em URL de envelope + chave pública; monta o envelope (`header\nitem\npayload`), com
  `event_id` derivado de `fn+request_id+event+ts` — o mesmo valor no header e no corpo, o que também
  deduplica retentativas do mesmo erro; `reportarErro` usa `AbortSignal.timeout(3000)` e **nunca lança**.
- `_shared/structured-logger.ts`: `emit()` passa a chamar `reportarErro` (fire-and-forget) quando o
  nível é `error` ou `fatal`. `warn`/`info` continuam só no log — `warn` é majoritariamente 4xx do
  cliente e encheria a cota do Sentry.
- O módulo é puro em relação ao ambiente: `montarEnvelope(evento, ambiente)` não lê env; só
  `ambienteDoProcesso()` e `dsnDoAmbiente()` leem, e ambas toleram `Deno.env` bloqueado.

## Variáveis de ambiente

| Variável | Efeito |
| --- | --- |
| `SENTRY_DSN` | ausente = desligado silenciosamente (nenhum fetch, nenhum erro) |
| `SENTRY_RELEASE` | opcional, agrupa releases |
| `SENTRY_ENVIRONMENT` | opcional, padrão `production` |

Nenhum header, env ou corpo de requisição é copiado para o evento: só os campos que o logger
escolheu logar, com `err`/`error` já serializados por `serializeError`.

## O que NAO foi coberto

- **Regras de alerta no painel do Sentry** (issue alert, quota, e-mail/Slack): são configuração da
  conta, não código. Depende do dono criar o alert rule para o projeto.
- **Gate no CI**: nenhum teste de CI consulta o Sentry — o gate real é o CI do repo, e o Sentry é
  para falha em produção.

## Camadas afetadas

- `supabase/functions/_shared/structured-logger.ts`
- `supabase/functions/_shared/sentry-reporter.ts` (novo)
- todas as Edge Functions (via `_shared`)

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Baixo: sem DSN, o comportamento é idêntico ao anterior. Com DSN, cada erro vira um POST de até 3s
  em background (não bloqueia a resposta HTTP).

## Dependencias

- 

## Criterio de aceite

- [x] Todo `log.error`/`fatal` das edges chega ao Sentry quando `SENTRY_DSN` está definido
- [x] Sem DSN ou sem permissão de env: desligado e sem exceção
- [x] Credencial e corpo de requisição não vazam para o evento
- [x] `deno test --allow-all supabase/functions/_shared/` → 112 passed, 0 failed

## Estado final

- **PRONTO** — commit `chore(edg-44)` nesta branch (PR #1235)
- NÃO VERIFICADO: nenhum evento chegou ao Sentry de verdade — sem `SENTRY_DSN` real nesta sessão
  e sem permissão de deploy de edge function (limite `function.max_count`). A prova é o teste
  unitário do envelope e do fetch mockado.
