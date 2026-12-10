# PLA-T037 — Validar o contrato comercial no servidor

- Origem: Fase 4 — Orçamentos (Plano de encerramento (100 etapas))
- Status auditoria: PARCIAL | Prioridade: P3 | Esforco: M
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
