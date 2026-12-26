# DB-13 — Módulo de pedido genérico incompleto (pagamento, rastreio, modelos, entrega parcial)

- Origem: Pedidos (Banco e migrations)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: o vendedor reaproveita pedidos recorrentes como modelo com um clique, sem redigitar catalogo e quantidades.

## Estado real conferido

A auditoria dizia "NAO IMPLEMENTADO" e "falta salvar e criar pedido a partir de modelo".
Medido no codigo: **criar pedido a partir de modelo ja funcionava** — `useQuoteInitialization.ts:590-596`
consome `state.templateItems` e `MeusOrcamentos.tsx:30` navega para o novo orcamento passando esse state.
Faltava apenas o caminho de ida: **salvar um pedido existente como modelo**.

## O que foi feito

- `OrderService.createTemplateFromOrder(orderId, nome)` — le os itens do pedido e grava
  `order_templates` + `order_template_items`. Se a gravacao dos itens falhar, o template recem-criado e
  removido (rollback), para nao deixar modelo vazio na tela do vendedor.
- `SaveOrderAsTemplateDialog.tsx` — dialogo com nome do modelo, estado de erro e de carregamento.
- Ligado em `OrderDetailHeader.tsx` ao lado do botao de PDF, visivel em qualquer pedido.

## Camadas afetadas

- `src/services/OrderService.ts` (`createTemplateFromOrder`)
- `src/components/orders/SaveOrderAsTemplateDialog.tsx` (novo)
- `src/components/orders/detail/OrderDetailHeader.tsx`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`
- O modelo pertence a quem o criou: RLS de `order_templates` permite select do proprio `user_id` (ou
  admin/manager/dev) e insert/update/delete apenas do proprio. Nao foi preciso migration.

## Raio de impacto

- A leitura de `orders` em `createTemplateFromOrder` passa pelo gate `check-seller-scope.mjs`; ficou anotada
  com `// rls-allow: lookup por id; RLS valida ownership e organizacao`, igual ao `getById` do mesmo arquivo.

## Criterio de aceite

- No detalhe de um pedido, "Salvar como modelo" cria o modelo com todos os itens.
- O modelo aparece em Meus Orcamentos e gera um novo orcamento com os mesmos itens.

## O que NAO foi verificado

- Nada rodou contra o Supabase real (sem credencial nesta sessao). A prova e `tsc --noEmit` limpo nos
  arquivos tocados e o gate de seller-scope verde.

## Estado final

- RESOLVIDO (salvar pedido como modelo implementado; criar a partir do modelo ja existia)
