# SIC-080 — Intenção de recompra persistida, com resíduos de validação

- Origem: 9. Recompra/reorder (Fluxos Sicoob)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: P
- Impacto no negocio: a recompra pode reaproveitar uma arte desatualizada.

## Estado real conferido

RESOLVIDO

A recompra ja reconsultava preco, minimo, estoque e personalizacao contra o catalogo
vigente (`sicoob-reorder/queryCurrentCatalog`). Faltava a **arte**: o orcamento novo
nascia sem nenhuma prova de qual arquivo foi aprovado no pedido original, e o item
podia seguir para producao sem arte — `require_sicoob_artwork_before_production()` so
barra pedido que ja tem alguma versao de arte registrada.

Medicao em producao (21/12/2026, REST/OpenAPI): `art_file_attachments` = 0 linhas,
`sicoob_order_artwork_versions` = 0 linhas, `quote_item_personalizations` sem linhas.
Base vazia, nada a migrar: a regra entra antes do primeiro dado real.

## O que falta (auditoria)

Nada. A "embalagem" citada pela auditoria nao existe em orcamento nem em pedido
(`sicoob_order_items` nao tem coluna de embalagem; `packaging_material/color/finish`
vivem so no cadastro de produto) — nao ha o que revalidar sem inventar campo novo.

## Camadas afetadas

- `supabase/migrations/20261223235500_sic080_recompra_herda_arte_aprovada.sql` —
  `carry_reorder_approved_art()` copia a versao aprovada da origem para o item novo
  somente se a especificacao nao mudou; `reorder_sicoob_quote_as_quote_with_art()`
  liga essa heranca ao fim da recompra (casa item por `sort_order`).
- `supabase/functions/sicoob-reorder/catalog.ts` — `SourceArtVersion`,
  `selectApprovedSourceArt()` (bloqueia item com duas artes aprovadas),
  `artSpecDivergence()`.
- `supabase/functions/sicoob-reorder/index.ts` — `loadApprovedSourceArt()`,
  `resolveInheritedArt()`, campo `source_art` por item, chamada da RPC `_with_art`.
- `scripts/qa/simular-recompra-arte-aprovada.py` — 8 cenarios em PostgreSQL descartavel.
- `supabase/functions/sicoob-reorder/catalog.test.ts` — 8 testes Deno.
- `supabase/schema-baseline.sql` — as duas funcoes novas, para o gate de drift semanal.

## Regras de negocio

- Arte aprovada so e herdada se `spec_snapshot` da versao aprovada for identico a
  personalizacao reconsultada agora (tecnica, cores, largura, altura). Divergencia de
  um campo = recompra nasce sem arte e o item volta para revisao antes de produzir.
- Item da origem com duas ou mais artes aprovadas nao herda nada: e ambiguo, exige
  decisao humana (`ReorderValidationError`).
- A copia e uma linha nova em `art_file_attachments` (a origem fica imutavel), com o
  mesmo `file_path`, o mesmo `spec_snapshot` e a trilha real de quem aprovou.

## Raio de impacto

- Recompra de orcamento (`sicoob-reorder`, `source.kind = 'quote'`).
- Recompra de pedido segue o caminho de arte por item (`sicoob_order_artwork_versions`),
  nao afetado por esta mudanca.

## Dependencias

- `20261212230000_plb18_art_item_version_approval.sql` (`art_file_attachments`
  versionada + `set_art_attachment_version()`).
- `20260927210000_sicoob_reorder_catalog_validity.sql` (RPC de recompra e idempotencia).

## Criterio de aceite

- [x] Recompra de orcamento com especificacao identica herda a arte aprovada.
- [x] Recompra com tecnica ou cor diferente nasce sem arte.
- [x] Origem sem arte aprovada (so pendente) nao herda.
- [x] Orcamento que nao e recompra devolve NULL sem estourar.
- [x] Execucao restrita a `service_role`.
- [x] Prova por mutacao: remover a guarda de especificacao faz o harness falhar.

## Estado final

- CONCLUIDO
