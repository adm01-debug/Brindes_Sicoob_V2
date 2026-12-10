# FE-100 — Tela de Clientes com KPIs fictícios e botões sem ação

- Origem: 10. Clientes (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: a tela de clientes passa números falsos e promete um cadastro que não existe.

## Estado real conferido

KPIs reais via `useClientsPortfolioKpis`; filtro por busca e ordenação (`sortClients`/`ClientSort`) e paginação implementados. Botão de cadastro de cliente deliberadamente ausente, com decisão documentada no código (CRM externo é a fonte única, somente leitura).

## O que falta (auditoria)

nada.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): `src/pages/ClientsPage.tsx` usa `useClientsPortfolioKpis` (hook real, linha 20) para os KPIs, `sortClients`/`ClientSort` (linha 2) para ordenação e tem campo de busca/filtro com paginação (`ClientsPagination`, `filteredCount`). O botão de cadastro foi conscientemente removido/nunca adicionado: comentário explícito na linha 232-233 'A base de clientes vem do CRM externo (somente leitura aqui): botão de cadastro nesta tela prometeria algo que não existe.' — decisão de arquitetura documentada no próprio código, coerente com a alternativa que o doc dava ('ou remoção do botão, se o CRM externo for a fonte única').
