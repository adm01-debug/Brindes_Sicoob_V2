# PLC-10 — Alertas de falha de CI e de "commit sem PR"

- Origem: A. CI/CD, GitHub e governança de entrega (Planos de melhorias e correções)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: P
- Impacto no negocio: falhas de CI e merges fora do fluxo ficam sem ninguém sabendo.

## Estado real conferido

O `notificar-falha.yml` (QA-43) já existia e funcionava — mas só avisava quem o chama.
Dos 25 workflows, **5 rodavam por `schedule` sem chamada nenhuma**: `contexto`,
`inventario-runtime-semanal`, `security`, `codeql` e `scorecard`. Falha de rotina
semanal ia para a aba Actions e morria lá. O `branch-protection-sentinel` também
não tinha `schedule:` — só olhava o último commit de cada push.

## O que faltava (auditoria)

1. Notificação de falha nos 5 workflows agendados.
2. Auditoria semanal de commit sem PR.

## Entrega

| Metade | Arquivo |
| --- | --- |
| Job `notificar-falha` nos 5 agendados | `.github/workflows/{contexto,inventario-runtime-semanal,security,codeql,scorecard}.yml` |
| Varredura semanal dos últimos 50 commits de `main` | `.github/workflows/branch-protection-sentinel.yml` |
| Gate que impede workflow agendado voltar a falhar em silêncio | `scripts/check-workflow-alertas.mjs` |
| 6 testes do gate | `tests/scripts/check-workflow-alertas.test.ts` |
| Registro e step de CI | `scripts/rules/rules/checkers.mjs`, `.github/workflows/ci.yml` |

O gate lê o bloco `on:` de cada workflow; se houver `schedule:` e o arquivo não citar
`notificar-falha.yml`, reprova. `notificar-falha.yml` em si é dispensado. Workflow que
só roda em `pull_request` não precisa de alerta — PR que quebra aparece no próprio PR.

## Regras de negócio

- Rotina agendada é vigia: vigia que para sem avisar dá falsa sensação de cobertura.
- Push direto em `main` deve ser exceção e, quando acontecer, é registrado no resumo
  da execução para conferência humana — não bloqueado automaticamente, porque squash
  com mensagem reescrita produz o mesmo efeito sem ser irregularidade.

## Critério de aceite

- Todo workflow com `schedule:` chama `notificar-falha.yml`.
- O sentinel relê uma janela de 50 commits e não só o último.

## Verificado

```
node scripts/check-workflow-alertas.mjs        -> 13 rotinas agendadas, todas notificam falha
npx vitest run tests/scripts/check-workflow-alertas.test.ts -> 6/6
actionlint (6 workflows tocados + ci.yml)      -> limpo
node scripts/check-workflow-supply-chain.mjs   -> 25 workflows, nenhum achado
```

O filtro de "commit sem PR" foi rodado contra o histórico real: **0 de 50** commits
ficaram fora do padrão (49 de `adm01-debug`, 1 de `github-actions[bot]`). Nenhum falso positivo.

**NÃO VERIFICADO:** a execução real do cron semanal só acontece na primeira segunda-feira
após o merge — não há como disparar o `schedule` a partir desta sessão.

## Estado final

- PRONTO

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
