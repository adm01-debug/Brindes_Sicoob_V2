# SIC-115 — Menções em comentários de pedido fictícias

- Origem: 12. Notificações (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: o usuário acha que avisou alguém, mas ninguém recebe.

## Estado real conferido

Menções passaram a ser reais em pedidos e orçamentos. OrderService.listMentionableManagers() (src/services/OrderService.ts:253-274) busca usuários de user_roles + profiles ativos; OrderCommentsTab.tsx:167-177 usa a lista para autocomplete ao digitar '@'. OrderService.addComment (linha 248) chama notificarMencoes, que resolve o nome citado e grava workspace_notifications para o usuário mencionado (linhas ~296-320). O mesmo padrão foi aplicado aos comentários de orçamento em useQuoteComments.ts (commit 889139157, 06/12/2026) e aos comentários de pedido (commit d5c5e9b5e, 07/12/2026), ambos já mergeados na main.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): Resolvido na main. src/services/OrderService.ts:253-274 (listMentionableManagers) busca usuários reais de user_roles (admin/dev/supervisor/manager/gerente_pa) + profiles ativos; src/components/sicoob/orders/OrderCommentsTab.tsx:167-177 usa essa lista para autocomplete ao digitar '@' (comentário no código, linha 165-166: 'SIC-115: mencoes reais... Agora vem de user_roles + profiles'). OrderService.addComment (linha 248) chama OrderService.notificarMencoes (linhas ~292-320), que resolve o nome citado e grava workspace_notifications para o usuário mencionado de fato. Mesmo padrão aplicado aos comentários de orçamento em src/hooks/useQuoteComments.ts (commit 889139157 'feat(orcamentos): citar @nome em comentario notifica de verdade o mencionado (SIC-115) (#718)', mergeado em main em 06/12/2026) e aos comentários de pedido (commit d5c5e9b5e, mergeado em main em 07/12/2026); confirmado `git merge-base --is-ancestor <sha> origin/main` = ancestral em ambos.
