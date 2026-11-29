# PLC-01 — CI hospedada não executa na `main` (startup_failure)

- Origem: A. CI/CD, GitHub e governança de entrega (Planos de melhorias e correções)
- Status auditoria: RESOLVIDO | Prioridade: P0 | Esforco: P
- Impacto no negocio: a versão que está no ar foi mesclada sem nenhum teste automático rodando no GitHub.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

restabelecer a execução de push e PR (billing/plano), rodar `ci.yml`, `sicoob-ci`, `e2e`, `codeql` e `security` no SHA `dc08200` e registrar a baseline verde.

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
- FECHADO em 2026-11-29: a CI voltou a executar em push na `main`. `gh run list --branch=main --limit 12` mostra os runs de `2026-11-29T01:39` **todos `success`** — Security Scan, CodeQL, Qualidade continua, Automacao local, Enterprise Compliance, Branch Protection Sentinel e Contexto para agentes de IA. O dispatch `Publicar funcoes Sicoob` de `01:16` tambem `success`. Os `startup_failure` do relatorio eram do periodo de bloqueio de billing (temporario, nao configuravel por codigo). Baseline verde registrada: push da `main` em `2026-11-29T01:39`. Nenhuma acao pendente.
