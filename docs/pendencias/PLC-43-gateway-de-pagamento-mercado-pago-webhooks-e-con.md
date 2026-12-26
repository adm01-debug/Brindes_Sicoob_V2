# PLC-43 — Gateway de pagamento (Mercado Pago), webhooks e conciliação automática

- Origem: E. Integrações e operação externa (Planos de melhorias e correções)
- Status auditoria: AGUARDANDO O DONO (23/12) | Prioridade: P2 | Esforco: G
- Impacto no negocio: o roadmap declara uma cobrança integrada que não existe.

## Estado real conferido

**NAO IMPLEMENTADO — e nao ha nada no repositorio.** Varredura em 23/12 de
`supabase/functions/`, `src/` e `supabase/migrations/` por `mercadopago`, `mercado_pago`
e `mercado pago`: **zero ocorrencias**.

## Decisao pendente (dono do produto)

A ficha pede explicitamente "decidir se o Sicoob precisa de cobranca online". Isso e
decisao de negocio, nao tecnica:

- **Se sim** — implementar gateway (Mercado Pago ou outro), webhook de confirmacao e
  conciliacao automatica com `quotes`/`orders`. Esforco G.
- **Se nao** — retirar formalmente do roadmap e fechar a ficha como descartada.

Enquanto nao houver a decisao, nada e construido: implementar um gateway que ninguem
vai usar adiciona superficie de pagamento (risco, PCI, segredo de terceiro) sem receita.

## O que falta

Decisao do dono: implementar ou retirar do roadmap. Ver secao acima.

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

- BLOQUEADO por decisao de produto — nenhum codigo depende disso hoje.
