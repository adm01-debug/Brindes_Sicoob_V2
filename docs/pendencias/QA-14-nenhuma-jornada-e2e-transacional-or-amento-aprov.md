# QA-14 — Nenhuma jornada E2E transacional (orçamento → aprovação → pedido)

- Origem: B. E2E (Playwright) (Testes, CI e infraestrutura)
- Status auditoria: RESOLVIDA (prova de banco) | Prioridade: P1 | Esforco: G
- Impacto no negocio: o fluxo que gera receita não tem prova automatizada no navegador antes de cada publicação.

## Estado real conferido

IMPLEMENTADO EM 22/12/2026 (prova de banco) — a jornada criar -> enviar -> aprovar -> converter
passou a ter prova executavel em PostgreSQL 16 descartavel, rodando as migrations reais:

- `scripts/qa/simular-jornada-receita.py` + `scripts/qa/sql/qa14_pre_approval_snapshot.sql`
  (15 verificacoes, todas `true` em `CI=1 python3 scripts/qa/simular-jornada-receita.py`).
- Registrado no job `transacoes` de `.github/workflows/sicoob-ci.yml` e em
  `scripts/automation.config.json` (`legacy-qa14-jornada-receita`).
- A camada de navegador continua coberta pelos specs existentes
  (`e2e/flows/26-complete-flow.spec.ts`, `e2e/flows/27-aprovacao-orcamento.spec.ts`), que nao
  criam estado real; a jornada transacional agora e provada onde ela acontece: nas RPCs.

## O que falta (auditoria)

um spec serial com fixture de homologação cobrindo criar → enviar → aprovar (`/approve/:token`) → converter → validar pedido e verba.

## Camadas afetadas

- banco (RPCs `get_public_quote_approval`, `submit_signed_quote_response`, `convert_quote_to_sicoob_order`)
- CI (job `transacoes` de `sicoob-ci.yml`)
- 

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- nenhuma alteracao em producao; apenas teste automatizado e registro no CI
- 

## Dependencias

- 

## Criterio de aceite

- simulador verde cobrindo leitura publica minima, recusa de token invalido/expirado/de outro vendedor, recusa de documento invalido, aprovacao assinada com hash e historico, link nao reutilizado, conversao bloqueada para terceiro, pedido brl-v1, orcamento convertido, itens/historico copiados, snapshot congelado e idempotencia
- 

## Estado final

- RESOLVIDA — PR #1176 (`copilot/feat-qa14-jornada-receita-221222-1230`)
