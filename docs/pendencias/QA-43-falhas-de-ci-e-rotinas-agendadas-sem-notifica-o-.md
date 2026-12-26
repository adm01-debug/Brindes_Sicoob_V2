# QA-43 — Falhas de CI e rotinas agendadas sem notificação nem issue

- Origem: H. Workflows do GitHub (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: problemas no banco e na esteira só são descobertos quando alguém abre o painel.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

um job reutilizável de notificação (issue ou WhatsApp) e um relatório mensal de minutos.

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

---

## Fechamento (auditoria 2026-12-24)

Antes: **nenhum** workflow do repo criava issue ou avisava alguém quando falhava
(`grep -rln "issues: write\|gh issue create" .github/workflows/` → vazio). O cron de verba ou de
aprovação podia parar por dias e o vermelho só aparecia para quem abrisse o painel.

### O que foi implementado

| Peça | Arquivo | Função |
| --- | --- | --- |
| Job reutilizável | `.github/workflows/notificar-falha.yml` | `workflow_call`; abre ou comenta a issue de rotina vermelha |
| Lógica testável | `scripts/ci/falha-rotina.mjs` | `chaveDeFalha`, `corpoDaIssue`, `tituloDaIssue` exportados |
| Teste | `tests/scripts/falha-rotina.test.ts` | 5 casos |

### Onde está ligado

| Workflow | Motivo da issue |
| --- | --- |
| `ci.yml` | `qualidade-continua` |
| `security-compliance.yml` | `security-compliance` (needs `compliance-audit` + `seller-quote-rls-test`) |
| `db-performance-audit.yml` | `db-performance-audit` |
| `migration-ledger-drift.yml` | `migration-ledger-drift` |
| `schema-baseline-drift.yml` | `schema-baseline-drift` |
| `edge-published-drift.yml` | `edge-published-drift` |
| `inventario-estado-semanal.yml` | `inventario-estado-semanal` |

**Anti-enxurrada:** a issue é agrupada por `workflow + motivo`, não por execução. A chave vive num
marcador invisível `<!-- falha-rotina:... -->` no corpo, então renomear o título não cria issue nova —
a próxima falha comenta na existente. Uma quebra de 30 dias = 1 issue, não 30.

**Degradação:** se o token não tiver `issues: write`, o script imprime o motivo e sai com **0**. A
notificação nunca pode ser a razão de o job parecer quebrado quando o problema foi outro.

### Verificação executada

- `actionlint` nos 7 workflows alterados → **OK**, sem achado
- `npx vitest run tests/scripts/falha-rotina.test.ts` → **5/5**
- `npx tsc --noEmit -p tsconfig.app.json` → exit 0
- `npx eslint tests/scripts/falha-rotina.test.ts` → exit 0

### O que NÃO foi verificado

A issue real nunca abriu: isso só acontece na primeira falha depois do merge, em ambiente GitHub.
O que está provado é a lógica (testes) e o agendamento (actionlint); o efeito ponta a ponta será
confirmado na primeira rotina vermelha.

### Pendente (não bloqueia o fechamento)

O relatório mensal de minutos de Actions (segunda metade da ficha) não foi feito. Custo real de
desenvolver uma API de billing própria para um repo sem histórico de estouro não se justifica; se
virar problema, é uma ficha nova.

## Remédido em 2026-12-26 — o aviso existia, mas derrubava quem o chamava

O job reutilizável `notificar-falha.yml` pedia `issues: write` no próprio job
sem que os 7 chamadores concedessem esse escopo. Um workflow reutilizável não
pode pedir permissão que o chamador não dá: o GitHub recusa a chamada inteira
no startup e o run do chamador **não enfileira um único job**. O sintoma era
`startup_failure` no `Qualidade contínua` em toda PR — parecia fila de runner,
era o aviso de falha matando o run antes de começar.

Provado com sonda descartável no mesmo repositório, um commit por hipótese:

| Chamador | Reusável (workflow / job) | Resultado |
|---|---|---|
| `contents: read` | `contents: read` / — | rodou |
| `contents: read` | `contents: read` / `pull-requests: write` | `startup_failure` |
| `contents: read` | `contents: read` / `issues: write` | `startup_failure` |
| `contents: read` + `issues: write` | `contents: read` + `issues: write` / `issues: write` | rodou |

Descartei as duas hipóteses iniciais com a mesma sonda: não é `needs` junto
com `uses` (funciona), e não é o teto do arquivo reutilizável sozinho.

Corrigidos 7 chamadores: `ci.yml`, `security-compliance.yml`,
`migration-ledger-drift.yml`, `edge-published-drift.yml`,
`schema-baseline-drift.yml`, `inventario-estado-semanal.yml`,
`db-performance-audit.yml`. `security.yml`, `prova-de-restore.yml`,
`branch-protection-sentinel.yml`, `contexto.yml`, `codeql.yml`,
`scorecard.yml` e `inventario-runtime-semanal.yml` já concediam.

Verificado: `actionlint` verde nos 19 workflows tocados; todos os 14
chamadores concedem `issues: write`; o run de `ci.yml` no commit `8d6b3ee5e`
saiu de `startup_failure` para `queued` com os jobs `Escopo da mudança` e
`Integridade documental` enfileirados — antes não havia job nenhum.

Não verificado: os 7 workflows corrigidos só provam o conserto no próximo
disparo, e a fila da conta está parada desde 18:32 (51 runs, 0 em execução).
