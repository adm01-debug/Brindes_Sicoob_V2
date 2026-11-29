# ADM-24 — Aba Bitrix24 depende de decisão de escopo

- Origem: Conexões (Admin, BI e IA)
- Status auditoria: BLOQUEADA_EXTERNA | Prioridade: P3 | Esforco: P
- Impacto no negocio: a tela sugere uma integração que o escopo diz não existir.

## Estado real conferido

DECISAO DE ESCOPO PENDENTE: a aba existe (`src/components/admin/connections/Bitrix24Tab.tsx`, `sync-quote-bitrix` deployada). Nao ha dado de Bitrix no banco nem decisao registrada de que o CRM oficial sera Bitrix24 - o CRM indicado pelo negocio e outro projeto Supabase. Manter a aba sem decisao gera tela que promete sincronizacao de um sistema que nao esta no escopo.

NAO IMPLEMENTADO

## O que falta (auditoria)

decidir manter ou remover; se mantiver, a sincronização com tabelas próprias.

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
