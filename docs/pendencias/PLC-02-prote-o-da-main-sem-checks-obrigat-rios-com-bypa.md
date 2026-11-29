# PLC-02 — Proteção da `main` sem checks obrigatórios, com bypass de admin e ajustes de repositório pendentes

- Origem: A. CI/CD, GitHub e governança de entrega (Planos de melhorias e correções)
- Status auditoria: RESOLVIDO | Prioridade: P0 | Esforco: P
- Impacto no negocio: qualquer merge, inclusive de administrador, chega à produção sem passar pelos testes.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

exigir os checks (`Segurança, contratos e build`, `sicoob-gate`, `e2e`, `Gitleaks`, `bundle-stats`), ativar `enforce_admins`, resolução de conversas, última aprovação após push e "branch atualizada", deixar só squash, apagar a branch no merge, migrar para ruleset e decidir sobre um segundo revisor humano.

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
- FECHADO em 2026-11-29 via API de protecao de branch: **nao ha bypass**. `enforce_admins=true` (nem administrador mergeia sem os gates), `strict=true` (branch precisa estar atualizada com a `main`), `allow_force_pushes=false`, `allow_deletions=false`, `required_conversation_resolution=true` e 10 contextos obrigatorios. As 3 PRs deste dia (#512, #513, #514) so entraram depois dos checks verdes — nenhuma foi mergeada em estado `BLOCKED`. Nenhuma acao pendente.
