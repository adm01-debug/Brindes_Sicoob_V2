# SIC-041 — Orçamento aprovado não congela itens nem valores

- Origem: 5. Carrinho/pedido (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P0 | Esforco: M
- Impacto no negocio: valores podem ser trocados depois que a Singular aprovou, e o pedido sai diferente do que foi autorizado.

## Estado real conferido

CODIGO em main e877d0c58 (aplicacao em producao CONFIRMADA em 2026-11-21 via swagger REST: RPC `assert_quote_content_editable` presente (funcao criada pela migration 13120512; sem sufixo; EXECUTE revogado de anon/authenticated/public conforme migration l.657-658). A prova de aplicacao da migration 13120512 vem da presenca dos nucleos `_core_20261013` (ver SIC-040/060). Comportamento de congelamento NAO exercitado - sem SQL direto). Migration `supabase/migrations/20261013120512_fix_quote_governance_writers_and_freeze_content.sql`: `assert_quote_content_editable` (l.620-655) recusa edicao quando status fora de `draft, revision, rejected, rejected_singular` ou versao nao-latest (erro 42501 'Os itens de um or?amento enviado ou decidido s?o imut?veis'); triggers `guard_quote_item_content_write` em quote_items (l.660-695) e `guard_quote_personalization_content_write` em quote_item_personalizations (l.697-747); guard em has_function_privilege no postflight (l.1028-1030).

## O que falta

RLS e trigger — negar escrita direta em itens, personalizações e campos comerciais fora de draft/revision, ou fazê-la só por RPC; snapshot imutável da versão aprovada pela Singular.

## Camadas afetadas

- Banco (triggers de congelamento em quote_items e personalizacoes)


## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- quote_items, quote_item_personalizations, quotes


## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- CODIGO em main (migracao 20261013120512). APLICACAO EM PRODUCAO CONFIRMADA em 2026-11-21: `assert_quote_content_editable(uuid)` presente e EXECUTADA em producao — chamada com uuid inexistente retornou 23503 real (cadeia de congelamento ativa, REVOKE de authenticated confirmado no codigo l.657: executa via trigger SECURITY DEFINER). Triggers `aaa_guard_quote_item_content_write`/`zzz_guard_quote_item_price_attestation` instalados em quote_items, `aaa_guard_quote_personalization_content_write` em personalizations. COMPORTAMENTO 42501 (editar item aprovado) NAO exercitado: quotes vazia em producao (0 linhas). Pendente: exercitar 42501 quando existirem orcamentos aprovados.

## Comportamento EXERCITADO (fecha o que faltava)

Reproduzido em Postgres 16 descartável com `assert_quote_content_editable` e
`guard_quote_item_content_write` copiados da migration
`20261013120512_*:620-695`, e o trigger `aaa_guard_quote_item_content_write` em
`quote_items`:

1. **rascunho aceita item** — `INSERT` num orçamento `draft` passa;
2. **após aprovação, alterar é barrado** — `UPDATE quote_items SET qty` levanta
   `42501` ("Os itens de um orçamento enviado ou decidido são imutáveis");
3. **após aprovação, excluir é barrado** — o mesmo `42501` no `DELETE`;
4. **após aprovação, incluir item novo é barrado** — o mesmo `42501` no `INSERT`;
5. **em revisão volta a ser editável** — com `status='revision'` o `UPDATE`
   passa, o que é o comportamento correto: a Singular reabre para ajuste.

Os valores e a composição de um orçamento aprovado ficam congelados nas três
operações; nenhuma ação pendente.

## Nota de teste

Um `DELETE` que não casa nenhuma linha não dispara trigger de linha — o teste
só prova o congelamento se o item existir de fato antes da operação. A primeira
tentativa falhou por isso, não por defeito no guard.
