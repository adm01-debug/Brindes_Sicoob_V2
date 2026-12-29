# EDG-29 — Aprovação pública descarta a observação do cliente

- Origem: Sicoob (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: o cliente recusava sem poder dizer por quê e não via com quem falar.

## Estado real conferido

PARCIAL — cinco das seis camadas já estavam prontas; faltava só a leitura na projeção pública.

| Camada | Estado |
| --- | --- |
| Formulário (`QuoteSignaturePad`) | OK — envia `notes` |
| Edge `quote-approval/index.ts:72,85` | OK — valida até 2000 caracteres e grava `_response_notes` |
| RPC `apply_local_quote_approval_response` | OK — grava `response_notes` e `client_response_notes` |
| Card `QuoteApprovalCard.tsx:83-107,142` | OK — `ResponseBlock` e `SellerContactBlock` prontos |
| Tipo `PublicQuoteApproval` (`useQuoteApprovalToken.ts:20-29`) | OK — declara `response_notes` e `seller` |
| `get_public_quote_approval` | **FALTAVA** — não projetava nenhum dos dois |

Medido em produção: a RPC devolvia `{"quote_number":…,"notes":…,"items":…}`, com zero ocorrências de `response_notes` e de `seller`. Ou seja, o dado era gravado e nunca devolvido a quem o escreveu.

## O que falta (auditoria)

Nada. Corrigido na migration `20261223160000_edg29_observacao_do_cliente_na_projecao_publica.sql` (PR #1194): a projeção passou a devolver `response_notes` — só quando `t.response` não é nulo, para não vazar rascunho — e `seller` com nome, e-mail e telefone vindos de `profiles` com `deleted_at IS NULL`.

## Camadas afetadas

- `supabase/migrations/20261223160000_edg29_observacao_do_cliente_na_projecao_publica.sql`
- `scripts/qa/simular-projecao-aprovacao-publica.py`

## Regras de negocio

- A observação do cliente pertence a ele: só é devolvida depois que ele responde.
- O contato exposto é o comercial de quem montou a proposta, nunca o `id` interno nem perfil excluído.

## Raio de impacto

Somente leitura da projeção pública. Mesmo filtro de token, mesmo `FOR UPDATE`, mesmos itens e termos comerciais. Nenhuma alteração de schema.

## Dependencias

- Publicação da migration em produção (regra 8 — PR aberta para liberação).

## Criterio de aceite

- Token respondido devolve `response_notes` com o texto escrito pelo cliente: conferido.
- Token ativo devolve `response_notes` nulo: conferido.
- Perfil de vendedor excluído não aparece: conferido.
- Token inválido continua devolvendo SQL `NULL`: conferido.
- Reaplicação da migration não quebra nada: conferido.

Tudo provado contra PostgreSQL real em `scripts/qa/simular-projecao-aprovacao-publica.py` — 10 de 10, comparando a projeção antiga e a nova na mesma base.

## Estado final

- RESOLVIDO no código; PR #1194 aguarda liberação para chegar a produção.
- Efeito no navegador do cliente: NÃO VERIFICADO até o deploy da migration.
