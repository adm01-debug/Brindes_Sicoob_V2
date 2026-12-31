# CI e entrega — Brindes Sicoob V2

## Estado comprovado em 24/12/2026

> Esta seção foi corrigida na auditoria de 24/12/2026 (PLC-11). O texto anterior,
> de 22/09/2026, dizia que o orçamento de Actions bloqueava a execução remota e
> que não havia entrega em produção comprovada. **Os dois pontos deixaram de ser
> verdade**: a CI roda em todo push e existe pipeline de entrega com gate de
> deploy. Quem lia o documento concluía que a CI era decorativa.

O repositório tem **25 workflows**. O que roda em todo push é a CI; o que roda por
`schedule` é vigia; o resto é operação sob demanda e só roda quando alguém dispara.

### Rotinas agendadas

| Workflow | Cron | O que vigia |
|---|---|---|
| `contexto.yml` | `7 * * * *` | Estado do repositório: código, banco, regras, publicação |
| `edge-published-drift.yml` | `0 5 * * *` | Função publicada em produção divergindo do código |
| `schema-baseline-drift.yml` | `17 7 * * 2` | Schema de produção contra `supabase/schema-baseline.sql` |
| `inventario-runtime-semanal.yml` | `23 9 * * 3` | Runtime das funções em produção |
| `inventario-estado-semanal.yml` | `41 10 * * 1` | Inventário de estado do repositório |
| `scorecard.yml` | `25 5 * * 1` | OpenSSF Scorecard da postura de segurança |
| `branch-protection-sentinel.yml` | `30 6 * * 1` | Push em `main` fora do fluxo de PR |
| `prova-de-restore.yml` | `0 4 1 1,7 *` | Prova de que o backup restaura (janeiro e julho) |

**Toda rotina agendada avisa quando quebra**: chama `notificar-falha.yml`, que abre
uma issue por `workflow + motivo`. Um gate (`scripts/check-workflow-alertas.mjs`)
reprova o build se um workflow com `schedule:` deixar de chamar o notificador —
vigia que para em silêncio é pior que vigia nenhum. Ver `docs/RUNBOOKS/CI_VERMELHA.md`.

### Workflows sob demanda

| Workflow | Gatilho | Serve para |
|---|---|---|
| `apply-sicoob-migrations.yml` | dispatch | Aplicar migration no banco de produção pelo caminho oficial |
| `deploy-sicoob-functions.yml` | dispatch | Publicar edge functions |
| `despublicar-funcoes-inertes.yml` | dispatch | Retirar de produção função sem uso |
| `automation-local.yml` | PR, push, dispatch | Automação de repo local |
| `dependency-review.yml` | PR | Bloquear dependência com vulnerabilidade conhecida |
| `pipeline-entrega.yml` | PR, dispatch | Esteira de entrega |
| `notificar-falha.yml` | workflow_call | Abrir issue quando outra rotina falha (QA-43) |

| Workflow | Responsabilidade |
|---|---|
| `ci.yml` | Typecheck/lint por baseline, imutabilidade de migrations, referências de runtime, cenários, suíte Vitest integral com cobertura, Deno, simulações PostgreSQL e build |
| `sicoob-ci.yml` | Fluxos transacionais Sicoob, experiência responsiva e PWA |
| `security.yml` | Gitleaks e verificações de segurança do repositório |
| `security-compliance.yml` | RLS remoto, ACL `SECURITY DEFINER` e isolamento entre personas |
| `migration-ledger-drift.yml` | Divergência entre migrations locais e ledger remoto |
| `e2e.yml` | Jornadas autenticadas com personas dedicadas |
| `codeql.yml` | Análise estática CodeQL |
| `bundle-check.yml` e `lighthouse.yml` | Orçamento de bundle e auditoria de experiência |
| `db-performance-audit.yml` | Auditoria programada do banco |

Os workflows que acessam o ambiente exigem os secrets inventariados em
[`secrets.md`](./secrets.md). Ausência de credenciais em gates remotos deve
falhar fechado; os testes locais explicitamente opcionais registram `skip`.

## Orçamento de minutos do GitHub Actions (QA-39)

O plano gratuito de repositório privado oferece 2.000 minutos/mês. O valor de
referência medido em 23 execuções verdes (13/12/2026) era ~38 min por passagem
de PR — `ci.yml` 17,0 · `sicoob-ci` 6,6 · `e2e` 4,2 · `lighthouse` 3,7 ·
`codeql` 3,4 —, o que dava ~54 passagens/mês, ou 13 a 18 PRs antes do bloqueio.

| Medida | Efeito no orçamento |
|---|---|
| Gate de escopo (`scripts/ci/escopo-codigo.mjs`) em 5 workflows | PR só de documentação devolve os checks obrigatórios em ~1 min |
| E2E por 3 shards, serializados (`max-parallel: 1`) | mantém cada lote abaixo do limite hospedado de 40 min |
| E2E noturno (`e2e-noturno`, cron 06:17 UTC) | a suíte inteira roda uma vez por dia fora do caminho da PR |
| `paths-ignore` e `concurrency: cancel-in-progress` | push novo cancela a execução anterior em vez de somar |

Regra de decisão: se o consumo mensal passar de 1.400 minutos (70% do plano),
o primeiro corte é o `lighthouse.yml` em PR (passa a rodar só no noturno e por
label), o segundo é o CodeQL sair do `push` e ficar só semanal.

## Fluxo de mudança

1. Criar branch/worktree isolado.
2. Implementar migrations cumulativas; não editar migration já presente na `main`.
3. Executar gates locais equivalentes ao CI.
4. Abrir PR e aguardar revisão e checks obrigatórios.
5. Aplicar migrations e publicar Edge Functions primeiro no ambiente de construção.
6. Executar smoke autenticado, conferir o ledger e registrar evidências.
7. Liberar ambiente superior somente depois dos gates verdes.

Não há automação de Semantic Release, changelog ou rollback por migration
reversa comprovada neste repositório. Rollback de banco segue estratégia
forward-only com migration corretiva e o runbook de incidente.
