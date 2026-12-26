# PLA-T037 — Validar o contrato comercial no servidor

- Origem: Fase 4 — Orçamentos (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: um vendedor pode enviar preço ou custo adulterado, e a margem ou o total aparecem errados ao cliente.

## Estado real conferido

Autoridade do preço decidida e implementada em 3 camadas server-side: alçada do PA no trigger de transição (sic026), coerência com catálogo externo na attestation (quote-price-attestation/handler.ts), e reconciliação final na conversão (convert_quote_to_sicoob_order). `docs/agentes/regras-dominio.md` não documenta essas regras (grep sem resultado para 'brl-v1'/'markup'/'quote-price-attestation').

## O que falta (auditoria)

Só falta documentar a regra (autoridade do preço, fórmula brl-v1, attestation) em docs/agentes/regras-dominio.md — código já resolvido.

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
- PARCIAL em 2026-12-10 (varredura automatizada, verificado adversarialmente): Autoridade do preço: supabase/migrations/20261205180000_sic026_alcada_do_pa_na_transicao_do_orcamento.sql:7-35 (trigger tg_quote_respects_pa_alcada) move a checagem de alçada do PA do navegador para o servidor na transição para pending/pending_singular_approval. Coerência catálogo×negociado: supabase/functions/quote-price-attestation/handler.ts (closeMoney, verifyQuoteCatalogItem, samePersonalizationSnapshot) reconsulta o catálogo externo e recusa divergência de preço/custo de personalização. Recomputação final: supabase/migrations/20260922224500_convert_quote_to_sicoob_order.sql:140-185 recalcula merchandise/personalização/markup/desconto/frete a partir de quote_items e rejeita (RAISE EXCEPTION 23514) se os totais persistidos divergirem da fórmula brl-v1.

## Estado real conferido em 2026-12-12 (producao)

- **RESOLVIDO**
- Medido em producao (12/12/2026): `save_quote_atomic` deriva `total_cost = setup_cost + unit_cost x quantidade` e recusa divergencia acima da tolerancia (migration `20261204143000`, aplicada; o comentario `PLA-T037` esta dentro da funcao viva). A alcada por perfil e conferida no trigger `trg_validate_quote_real_discount` (migration `20261207430000`, aplicada), que usa o maior entre desconto em reais e percentual, aplica o padrao de 5% ao vendedor sem linha em `seller_discount_limits` e so aceita avanco acima do teto com pedido `approved` amarrado a `approved_quote_row_version`. Conferido em `pg_proc`, `pg_trigger` e `supabase_migrations.schema_migrations`.

## Fechamento em 26/12/2026

- **RESOLVIDO.** O código já estava pronto nas três camadas; faltava apenas a documentação que a
  própria auditoria apontou como pendência.
- `docs/agentes/regras-dominio.md` ganhou a seção "Autoridade do preço — a decisão é do servidor,
  em 3 camadas": gravação (`save_quote_atomic`), alçada (`trg_validate_quote_real_discount`, maior
  entre reais e percentual, padrão de 5%, liberação só com pedido `approved` amarrado à versão),
  conversão (fórmula `brl-v1` em `convert_quote_to_sicoob_order`) e os dois complementos
  (`tg_quote_respects_pa_alcada` e a edge `quote-price-attestation`).
- Nenhuma linha de código mudou: a ficha pedia documentação, e é o que foi entregue.
