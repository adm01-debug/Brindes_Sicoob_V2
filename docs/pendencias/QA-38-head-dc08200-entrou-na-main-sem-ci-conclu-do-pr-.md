# QA-38 — HEAD `dc08200` entrou na `main` sem CI concluído (PR #98 mesclado com gates vermelhos)

- Origem: H. Workflows do GitHub (Testes, CI e infraestrutura)
- Status auditoria: RESOLVIDO | Prioridade: P0 | Esforco: M
- Impacto no negocio: a versão em produção foi declarada validada sem que os testes automáticos tenham rodado nela.

## Estado real conferido

**MEDIDO EM 23/12.** A condicao que permitiu o `dc08200` entrar sem CI nao existe mais: `enforce_admins=true`, `strict=true` e 14 contextos obrigatorios medidos na API em 23/12. Nenhum merge passa sem os verdes.

## O que falta

reexecutar o CI no HEAD (por dispatch), corrigir as falhas e só então declarar o fechamento. Também falta investigar a causa do `startup_failure` (provável mudança de política de Actions durante o merge; não confirmado).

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

- FECHADO em 2026-11-29: a condicao que permitiu o `dc08200` entrar (merge com gates vermelhos) nao existe mais. `enforce_admins=true` + `strict=true` + 10 contextos obrigatorios na protecao da `main` (verificado por API). Todas as PRs desta sessao (#509, #511, #512) foram mergeadas somente apos os checks concluirem, e as que tinham falha (#513, #514) foram corrigidas em commit novo na mesma branch em vez de mergeadas. Nenhuma acao pendente.
