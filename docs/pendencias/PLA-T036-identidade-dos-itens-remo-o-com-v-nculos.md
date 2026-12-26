# PLA-T036 — Identidade dos itens: remoção com vínculos

- Origem: Fase 4 — Orçamentos (Plano de encerramento (100 etapas))
- Status auditoria: PARCIAL | Prioridade: P3 | Esforco: P
- Impacto no negocio: remover um item pode deixar arte aprovada órfã ou referenciar produto errado.

## Estado real conferido

Não existe regra nomeada de 'remoção com vínculos', mas o efeito é coberto pelo guard geral de imutabilidade pós-aprovação: save_quote_atomic recusa qualquer gravação (inclusive remoção de item) fora de draft/revision/rejected* (supabase/migrations/20261013123000_preserve_atomic_quote_save_under_governance.sql:198), e o mesmo conjunto de status é a única janela editável no cliente (src/lib/quote-status-config.ts:107-112). Não há coluna de aprovação de arte por item no schema.

## O que falta (auditoria)

Documentar explicitamente em docs/agentes/regras-dominio.md que a imutabilidade pós-aprovação é a regra que evita o órfão de arte/pedido; se o negócio quiser uma mensagem de erro dedicada (em vez do genérico 'use o fluxo formal'), é ajuste cosmético.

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
- PARCIAL em 2026-12-10 (varredura automatizada, verificado adversarialmente): Não existe conceito de 'arte aprovada' separado no banco (nenhuma coluna approved em quote_item_personalizations, nenhuma tabela art_approval). Mas o risco descrito (remover item que já tem arte/pedido vinculado) é estruturalmente bloqueado: EDITABLE_QUOTE_STATUSES em src/lib/quote-status-config.ts:107-112 só permite edição (incl. remoção de item) em draft/revision/rejected/rejected_singular, e o mesmo guard é replicado no servidor em supabase/migrations/20261013123000_preserve_atomic_quote_save_under_governance.sql:198 ('IF NOT v_quote.is_latest_version OR v_quote.status NOT IN (\'draft\',\'revision\',\'rejected\',\'rejected_singular\') THEN ... RAISE EXCEPTION'). Ou seja, uma vez aprovado/convertido (quando arte e pedido existem), o orçamento e seus itens ficam imutáveis — não há caminho para remover item com vínculo aprovado.

## Fechamento em 26/12/2026

- **RESOLVIDO.** O mecanismo é o guard geral de imutabilidade, e é o que foi documentado.
- `docs/agentes/regras-dominio.md` ganhou a seção "Imutabilidade pós-aprovação — é ela que protege
  arte e pedido", explicando por que não existe coluna de arte aprovada: fora de
  `draft/revision/rejected/rejected_singular` (`20261013123000:198`) nenhuma gravação passa, e
  remover item é uma gravação.
- A mensagem de erro dedicada fica registrada como cosmético — não é funcionalidade faltando.
