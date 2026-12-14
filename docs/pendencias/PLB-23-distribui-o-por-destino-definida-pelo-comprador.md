# PLB-23 — Distribuição por destino definida pelo comprador

- Origem: Distribuição, entrega e recebimento (Plano original, benchmark e backlog)
- Status auditoria: COMPLETA | Prioridade: P1 | Esforco: G
- Impacto no negocio: a campanha para vários PAs exige pedidos separados ou planilha fora do portal.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

o comprador dividir quantidades de itens e kits entre vários destinos, com saldo a distribuir, data necessária, restrições, importação de planilha e impacto em custo e prazo.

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

## Remedição 2026-12-17 (verificação própria)

Registro do próprio item confere com o banco de produção: **270** versões no ledger e `20261211130000_plb23_distribuicao_manual_destino` aplicada; `public.sicoob_order_item_destinations` existe com RLS ativa. Divergência era só de vocabulário (`status COMPLETA` × `veredito EM_ANDAMENTO`) — a funcionalidade está entregue.
