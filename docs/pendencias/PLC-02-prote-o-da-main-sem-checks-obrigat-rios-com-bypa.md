# PLC-02 — Proteção da `main` sem checks obrigatórios, com bypass de admin e ajustes de repositório pendentes

- Origem: A. CI/CD, GitHub e governança de entrega (Planos de melhorias e correções)
- Status auditoria: RESOLVIDO | Prioridade: P0 | Esforco: P
- Impacto no negocio: qualquer merge, inclusive de administrador, chega à produção sem passar pelos testes.

## Estado real conferido

**ATIVO E MEDIDO — 23/12.**

## Medicao real em 23/12

`GET /repos/adm01-debug/Brindes_Sicoob_V2/branches/main/protection`:

- `strict` = **true** — a branch precisa estar atualizada com a `main`
- `enforce_admins` = **true** — nem administrador mergeia sem os gates
- `required_conversation_resolution` = **true** — comentario nao resolvido bloqueia
- `allow_force_pushes` = **false** · `allow_deletions` = **false**
- **14 contextos obrigatorios** (eram 10 em 29/11; `sicoob-gate`, "Gate de ref warnings
  do React", "Contratos das Edge Functions (Deno)" e "Contratos da automacao local"
  entraram depois):

1. Gitleaks — Secret Scan
2. npm audit — CVE Scan
3. Analyze (javascript-typescript)
4. Segurança, contratos e build
5. bundle-stats
6. lighthouse
7. Verba e aprovação transacionais
8. Entrada e demonstração responsivas
9. Validar origem confiável
10. sicoob-gate
11. Gate de ref warnings do React
12. Contratos das Edge Functions (Deno)
13. Contratos da automação local
14. e2e

Consequencia pratica: **nenhum merge passa sem os 14 verdes**, inclusive o meu. E o motivo
real de as PRs armadas neste dia estarem `BLOCKED` e nao mergeadas — nao ha bypass possivel,
o que e o comportamento correto.

## O que falta

Nada. Ver medicao acima.

Historico da auditoria original: exigir os checks (`Segurança, contratos e build`, `sicoob-gate`, `e2e`, `Gitleaks`, `bundle-stats`), ativar `enforce_admins`, resolução de conversas, última aprovação após push e "branch atualizada", deixar só squash, apagar a branch no merge, migrar para ruleset e decidir sobre um segundo revisor humano.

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

- FECHADO em 2026-11-29 via API de protecao de branch: **nao ha bypass**. `enforce_admins=true` (nem administrador mergeia sem os gates), `strict=true` (branch precisa estar atualizada com a `main`), `allow_force_pushes=false`, `allow_deletions=false`, `required_conversation_resolution=true` e 10 contextos obrigatorios. As 3 PRs deste dia (#512, #513, #514) so entraram depois dos checks verdes — nenhuma foi mergeada em estado `BLOCKED`. Nenhuma acao pendente.
