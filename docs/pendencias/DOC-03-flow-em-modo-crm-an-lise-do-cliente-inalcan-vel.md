# DOC-03 — Flow em "modo CRM" (análise do cliente) inalcançável

- Origem: Tema A — README.md (raiz) e visão geral (Documentação funcional)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: a análise de cliente com dados do CRM, vendida como diferencial, não está disponível.

## Estado real conferido

src/pages/ClientDetailPage.tsx:276-278 tem o botão 'Perguntar ao Flow sobre este cliente' que abre ExpertChatDialog com clientId/clientName (linhas 298-303). Corrigido pelo PR #725 ('feat(flow): ficha do cliente abre o Flow em modo CRM com os dados do cliente'), com comentário no próprio código citando DOC-03 como resolvido.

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
- FECHADO/RESOLVIDO em 2026-12-10 (triagem automatizada dos itens P2/P3 restantes, verificado por leitura de codigo e grep): src/pages/ClientDetailPage.tsx:276-278 tem o botão 'Perguntar ao Flow sobre este cliente' que abre ExpertChatDialog com clientId/clientName (linhas 298-303). Corrigido pelo PR #725 ('feat(flow): ficha do cliente abre o Flow em modo CRM com os dados do cliente'), com comentário no próprio código citando DOC-03 como resolvido.
