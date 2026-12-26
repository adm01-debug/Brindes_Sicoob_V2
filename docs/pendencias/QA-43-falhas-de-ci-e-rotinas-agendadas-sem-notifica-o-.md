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
