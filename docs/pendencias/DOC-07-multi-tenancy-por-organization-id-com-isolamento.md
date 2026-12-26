# DOC-07 — Multi-tenancy por `organization_id` "com isolamento completo"

- Origem: Tema A — README.md (raiz) e visão geral (Documentação funcional)
- Status auditoria: DOC_DIVERGENTE | Prioridade: P2 | Esforco: G
- Impacto no negocio: quem consulta os documentos acredita num isolamento entre clientes que o banco não implementa nessas tabelas.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

reescrever o README e os docs 01-04 para o modelo real (cooperativas → PAs → vendedores) ou concluir a multi-tenancy.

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

## Resolvido em 2026-12-24 — README alinhado ao isolamento real

`README.md` fazia a afirmação "Multi-tenancy via `organization_id` com isolamento completo" e era a
origem desta pendência. Substituída por duas linhas verificadas:

- isolamento efetivo **por cooperativa** (`current_user_cooperativa_id()`), com o posto de atendimento
  como segundo nível, provado por `scripts/qa/simular-rls-cruzada-sicoob.py`;
- `organization_id` existe só em `quotes`, `orders` e `order_items`, é **anulável** e **não** é eixo de
  autorização — com aviso explícito para não usá-la em policy.

Medição que fundamenta a correção: 294 menções a `cooperativa_id` nas migrations contra 45 arquivos
com `organization_id`. Detalhe completo na ficha do DB-35.

`NÃO VERIFICADO`: contagem no catálogo de produção (sem credencial nesta sessão); a base é o DDL versionado.
