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


## Reauditoria 2026-12-24

O bloco "O que falta" acima foi escrito antes da proteção existir e ficou desatualizado. Medido na
API do repositório hoje, item por item do que a ficha pedia:

| Item pedido | Medido |
|---|---|
| exigir os checks | **14** contextos obrigatórios (não 5): `Segurança, contratos e build`, `sicoob-gate`, `e2e`, `Gitleaks — Secret Scan`, `bundle-stats`, `lighthouse`, `npm audit — CVE Scan`, `Analyze (javascript-typescript)`, `Verba e aprovação transacionais`, `Entrada e demonstração responsivas`, `Validar origem confiável`, `Gate de ref warnings do React`, `Contratos das Edge Functions (Deno)`, `Contratos da automação local` |
| `enforce_admins` | `true` — não há bypass |
| resolução de conversas | `true` |
| última aprovação após push | `false`, de propósito: com `required_approving_review_count: 0` e um único colaborador humano, ligar isso mantém todo PR em `BLOCKED` para sempre (foi a causa do PR #184) |
| branch atualizada | `strict: true` |
| só squash | `allow_merge_commit=false`, `allow_rebase_merge=false`, `allow_squash_merge=true` |
| apagar branch no merge | `delete_branch_on_merge=true` |
| migrar para ruleset | **não migrar** — decisão em `docs/BRANCH_PROTECTION.md` |
| segundo revisor humano | não existe; quando existir, restaurar `required_approving_review_count: 1` |

O bug de percepção que gerou esta ficha: o *título* — "proteção da `main` sem checks obrigatórios,
com bypass de admin" — descreve um estado que deixou de ser verdade sem que ninguém reescrevesse o
título. O corpo já dizia `FECHADO em 2026-11-29` só no último item da lista, onde ninguém lê.

### O que de fato faltava, e foi corrigido

Nada na configuração. O que faltava era o **sentinela** aceitar `lovable-dev[bot]`,
`gpt-engineer-app[bot]` e `renovate[bot]` como autores legítimos de push em `main` — coberto e
corrigido em QA-58 (mesma sessão), com o motivo registrado lá.

Nenhum merge ou push foi forçado para "provar" o bloqueio: a API é a fonte de verdade e forçar um
merge vermelho em `main` seria o dano que a proteção existe para evitar.
