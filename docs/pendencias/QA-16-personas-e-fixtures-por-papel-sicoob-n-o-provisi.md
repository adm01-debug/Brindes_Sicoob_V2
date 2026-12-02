# QA-16 — Personas e fixtures por papel Sicoob não provisionadas para CI

- Origem: B. E2E (Playwright) (Testes, CI e infraestrutura)
- Status auditoria: BLOQUEADA_EXTERNA | Prioridade: P1 | Esforco: M
- Impacto no negocio: sem as contas, não há como testar o fluxo PA → gestor.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

decidir e criar as contas de homologação por papel, cadastrar os secrets e completar os documentos (sem senha padrão).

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

- **Medido em 01/12/2026 no projeto oficial `cfmzkthhgliqelozlmwu`** (contagens, sem expor
  endereços): `auth.users` tem **14 contas**, das quais **13 batem em padrão de teste**
  (`e2e|test|qa|playwright|.test|example.com`); **nenhuma** sem e-mail confirmado, **nenhuma** órfã
  de `profiles`, **nenhuma** marcada como excluída. Ou seja, personas existem — a ficha estava
  errada ao dizer que não há provisionamento nenhum.
- **O que realmente falta, e é específico:** o enum `public.app_role` tem 9 valores
  (`admin, manager, vendedor, supervisor, dev, gestor_compras, gerente_pa, comprador_pac,
  comprador_singular`) e `public.user_roles` distribui assim — `vendedor` 5, `gerente_pa` 3,
  `admin` 2, `dev` 2, `gestor_compras` 2, `comprador_singular` 1 — **e `comprador_pac` fica com
  zero usuários**. É justamente o papel do comprador do PA, tratado como cidadão de primeira
  classe nas policies de verba (`pa_budgets_buyer_select` e os guardas
  `pa_budgets_active_scope_*`, migration 20261013115605). Sem essa persona, a jornada principal do
  produto não tem como ser exercitada por teste nem por piloto.
- **Por que não provisionei aqui:** AGENTS.md proíbe E2E/QA apontando para o projeto oficial
  (`scripts/e2e-target.mjs`), e o ambiente de homologação segregado é o PLA-T005, que ainda não
  existe. Criar a persona no oficial resolveria o número e pioraria a regra. Fica amarrado ao
  PLA-T005 e aos 4 itens de configuração do E2E isolado (ver bloco de 01/12/2026 no topo do
  `PENDENCIAS.md`).
- Nota de consistência: ninguém tem `supervisor`; os 2 `admin` são o alias legado documentado em
  `docs/agentes/regras-dominio.md:10-11`. Não é divergência.
