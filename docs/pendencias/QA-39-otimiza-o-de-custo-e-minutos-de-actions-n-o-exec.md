# QA-39 — Otimização de custo e minutos de Actions não executada (runners voltaram a ser hospedados)

- Origem: H. Workflows do GitHub (Testes, CI e infraestrutura)
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: M
- Impacto no negocio: o repositório privado no plano gratuito pode voltar a parar todo o CI por falta de minutos, como em 16/09.

## Estado real conferido

ACONTECEU DE NOVO em 13/12/2026: a conta foi bloqueada por fatura e nenhum job do Actions executa.

Evidência (API do GitHub):

- 16:29Z — execuções na `main` ainda verdes (CodeQL, Security Scan, Compliance, Automação local).
- 16:49Z em diante — todas as execuções falham em ~5 s, com `steps: []` e `runner_name` vazio.
- Anotação do check-run: `The job was not started because your account is locked due to a billing issue.`
- 19:05Z — `gh run rerun` no workflow mais barato (Dependency Review) falha igual, com 0 passos: o bloqueio persiste.

Custo real medido (23 execuções verdes, 2 por workflow, soma das durações dos jobs):

| Workflow | min por execução |
| --- | --- |
| Qualidade contínua (`ci.yml`) | 17,0 |
| Portal Sicoob (`sicoob-ci.yml`) | 6,6 |
| E2E Playwright (`e2e.yml`) | 4,2 |
| Lighthouse (`lighthouse.yml`) | 3,7 |
| CodeQL (`codeql.yml`) | 3,4 |
| Bundle Size (`bundle-check.yml`) | 1,2 |
| Security Scan (`security.yml`) | 0,8 |
| demais (Compliance, Pipeline, Automação, Dependency, Sentinel) | 1,9 |
| **Passagem completa por PR** | **~38** |

Capacidade no plano gratuito (2.000 min/mês): 2.000 ÷ 38 = **~54 passagens**. Como cada PR gasta 3–4 passagens (push + correção), a cota sustenta **13 a 18 PRs por mês** — e este repositório opera muito acima disso. O bloqueio não é acidente de um dia: é a cota estourada.

Os 13 checks obrigatórios da `main` dependem desses mesmos workflows, então sem cota nenhum PR entra: `mergeStateStatus` de toda PR aberta fica `BLOCKED`.

## O que falta (auditoria)

1. ~~Gate de escopo por PR~~ **IMPLEMENTADO** na PR #977 (`scripts/ci/escopo-codigo.mjs` + job `escopo` em `ci.yml`, `sicoob-ci.yml`, `e2e.yml`, `lighthouse.yml`, `bundle-check.yml`): PR só de `docs/**` e `*.md` devolve os checks obrigatórios como `skipped` em ~1 min; qualquer dúvida (evento != PR, compare com erro, truncado, job quebrado) mantém a suíte completa. Aguarda merge — é regra 8.
2. Build compartilhado: `npm ci` + `npm run build` uma vez e artefato reusado por Qualidade contínua, Bundle e E2E. `ci.yml` sozinho é 45% do custo medido.
3. E2E completo por label ou noturno, em vez de toda PR.
4. Meta de custo documentada e alerta quando o consumo mensal passar do limite acordado.
5. Decisão de orçamento (comprar minutos x rodar em runner próprio na VPS): é decisão do dono, não de código.

## Camadas afetadas

- `.github/workflows/**` — itens 2–4 são regra 8: PR de workflow, decisão do dono
- `scripts/ci/escopo-codigo.mjs` — classificador do item 1; roda só com `node`, sem dependência nova

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Mudar workflow sem CI ativa não pode ser validado; e editar os checks obrigatórios às cegas pode deixar todo PR permanentemente `BLOCKED` (pior que o bloqueio atual). Por isso a otimização não foi aplicada nesta rodada.

## Dependencias

- Restabelecer cota/fatura do Actions (dono)
- Decisão de orçamento (dono)

## Criterio de aceite

- PR só de documentação consome menos de 5 minutos de Actions e continua com os 13 checks reportados.
- `npm ci` + `npm run build` executam uma única vez por PR e são reusados pelos demais jobs.
- Consumo mensal medido e abaixo da cota, com meta registrada.

## Estado final

- PARCIAL — causa medida com precisão; item 1 (gate de escopo) implementado e verificado em PR #977, aguardando merge; itens 2–5 pendentes, com o restante da validação bloqueado pela fatura do Actions.
