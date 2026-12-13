# SIC-053 — Preços do orçamento sem autoridade no servidor

- Origem: 6. Orçamento e versionamento (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: M
- Impacto no negocio: preço e custo do orçamento podem ser manipulados sem trava no servidor.

## Estado real conferido

PRONTO/DESCARTADO em main e877d0c58. `supabase/functions/quote-price-attestation/contract.ts` (exactMoney, verifyQuoteCatalogItem, isQuoteCatalogSnapshotUnchanged), `handler.ts` l.199-211 valida unit_cost/setup/total contra tabela vigente, l.364-373 revalida snapshot de catalogo, l.384-394 registra atestado via RPC `register_quote_price_attestation`; `index.ts` exposto via sicoob-kit-quote (`op: price-attestation`). Autoridade do preco negociado continua decisao comercial (auditoria dimensao 11).

## O que falta (auditoria)

RPC — conferir a parcela da personalização e um piso ou snapshot de preço de catálogo com a origem gravada. A autoridade do preço negociado é decisão comercial pendente (`auditoria-tecnica-2026-10-02.md`, dimensão 11).

## Camadas afetadas

- Edge function (quote-price-attestation), RPC


## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- quote-price-attestation, sicoob-kit-quote


## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- PRONTO (validacao server-side integrada em main)

- Medição de 2026-12-02, contra a `main` e o projeto oficial. Dos dois pontos de "o que falta", **um
  já estava feito e o outro é desta PR**:
  - **A parcela da personalização JÁ é conferida no servidor.**
    `supabase/functions/quote-price-attestation/handler.ts:206-210` compara `unit_cost`,
    `setup_cost` e `total_cost` de cada personalização (multiplicados por `positions`) e o
    `technique_name` contra o que `buildVerifiedPersonalization` calcula a partir das RPCs de
    opções e preço do catálogo vigente, e recusa com "O preço da personalização diverge da tabela
    vigente". Há teto de volume na mesma função (50 personalizações por validação, 10 por item,
    HTTP 413). Esse bullet está fechado.
  - **O lastro de preço era a lacuna real, e é o que esta PR fecha.**
    `private.quote_price_attestations` tinha 9 colunas e **nenhuma de valor**. O vínculo
    criptográfico já era forte — `payload_hash` é
    `sha256(quote - 'price_attestation_id' || 0x1f || items || 0x1f || history)` e
    `consume_quote_price_attestation` só consome recalculando o mesmo hash — mas hash não é
    reversível: com a linha do atestado na mão, sem o payload, não se responde "qual era o total
    atestado?". A migration `20261202020000` acrescenta `attested_total`, `attested_subtotal`,
    `attested_discount_amount`, `attested_total_cost` e `attested_item_count`, preenchidos pelo
    emissor. Só acrescenta: hash, expiração, consumo e assinatura seguem idênticos.
- **Correção de um diagnóstico que circulou e está errado:** não é verdade que `save_quote_atomic`
  "zera o lastro" ao atualizar. Ele zera `catalog_checked_at`, `catalog_available_stock`,
  `catalog_minimum_quantity`, `catalog_valid_until`, `catalog_stock_is_reserved`,
  `historical_unit_price` e `price_changed`, e o próprio código explica por quê: *"Qualquer edição
  invalida a consulta ao catálogo da recompra, como o antigo delete-recreate fazia ao nascer linhas
  novas sem esses campos."* Esses campos são o resultado da revalidação de catálogo da **recompra**,
  não o atestado. Depois de editar o item, comparar com o preço histórico não significa nada.
  O lastro do atestado é o `payload_hash`, que essa atualização não toca.
- **O que continua aberto não é engenharia:** a autoridade do preço **negociado** segue decisão
  comercial do dono (`auditoria-tecnica-2026-10-02.md`, dimensão 11). Enquanto ela não vier, o
  servidor valida custo de catálogo e de personalização, e agora registra o número atestado.

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `RESOLVIDO`, veredito `RESOLVIDO em main pela PR #317 (recupera PR #175/#290 fechadas sem merge, 12/12/2026). supabase/migrations/20261117092000_quote_price_attestation_gate.sql + supabase/functions/quote-price-attestation `.
