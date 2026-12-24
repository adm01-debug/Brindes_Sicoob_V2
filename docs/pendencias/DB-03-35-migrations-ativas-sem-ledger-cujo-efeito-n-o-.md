# DB-03 — 35 migrations ativas sem ledger cujo efeito não existe no banco

- Origem: Ledger e governança de schema (Banco e migrations)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: risco de alguém "aplicar pendências" e recriar tabelas locais de produtos, clientes e cores que conflitam com os sistemas oficiais.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

registrar formalmente "superada/abandonada" por arquivo e mover para `migrations_archive/` (como foi feito com o cluster `20250103_*`), além de remover os nomes da lista estática `external-db-config.ts:123-124`.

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

---

## Fechamento (auditoria 2026-12-24)

A ficha pedia três coisas; as três foram conferidas uma a uma contra o repositório.

### 1. Veredito curado "superada/abandonada" por arquivo — **entregue**

`scripts/db/classify-migrations-manifest.mjs:34` mantém `SUPERADAS_CURADAS` com **29 versões**,
cada uma com o motivo e a prova no banco, em vez de heurística. Os lotes:

| Lote | Entradas | Evidência |
| --- | ---: | --- |
| Cluster legado `20250103` / catálogo local | 2 | catálogo migrou para o serviço externo `doufsxqlfjyuvxuezpln` |
| Curadoria 02/12/2026 (cético barrou 19 de 28) | 5 | `supabase/migrations_archive/README.md` |
| Segunda curadoria 02/12/2026 | 5 | idem |
| Lote `202612*` de 12/12/2026 | 14 | idem, seção `2026-12` |
| Outras do cluster legado | 3 | idem |

Além disso `APLICADAS_POR_FORA_CURADAS` cobre as versões cujo objeto **existe** em produção mas não
entrou no ledger — mesmo efeito, caminho diferente.

### 2. Mover para `migrations_archive/` — **entregue**

- `supabase/migrations_archive/2026-12/` tem **30 arquivos**; a seção `2026-12` do README documenta o
  lote.
- `supabase/migrations_archive/2025/` tem o cluster `20250103`.
- As 14 versões `202612*` do lote curado **não estão mais** em `supabase/migrations/` (verificado
  arquivo por arquivo: `20261202160000` … `20261209210000`).
- Zero arquivos com prefixo `20250103` em `supabase/migrations/`.
- `scripts/check-migration-immutability.mjs:25-28` trata `supabase/migrations_archive/` explicitamente
  como **não sendo remoção** — o arquivamento é o mecanismo previsto, não uma exceção.

### 3. Remover os nomes da lista estática — **já não havia o que remover**

| Lista | Arquivo:linha | Estado |
| --- | --- | --- |
| `COMPANY_TABLES` | `supabase/functions/_shared/external-db-config.ts:111` | `bitrix_clients` **já removida** na `c5f72f8bf` (CRM nativo, PLC-42) |
| `PRODUCT_TABLES` | `:19-77` | contém `products`, `categories`, `suppliers`, `color_*` — **corretas**: esta lista descreve as tabelas do banco **externo** do catálogo (`:186` mapeia para o rótulo `products`), não tabelas locais |
| `SYSTEM_TABLES` | `:121-133` | `orders` e `order_items` estão ali **de propósito**: são tabelas locais reais e em uso (`QuoteOrderBadge.tsx:30`, `GoalTracker.tsx:22`, `OrdersHeatmap.tsx:15`, `MyPendingOrdersWidget.tsx:58`, `MyClientsWidget.tsx:127`, `ConversionFunnel.tsx:78`, `CustomizableDashboard.tsx:224`, `GestorApprovalsPage.tsx:53`) |

Remover estas entradas teria **quebrado** o sistema, não limpado: `PRODUCT_TABLES` alimenta o roteador
de leitura e `SYSTEM_TABLES` é a trava que impede a edge function de apontar para tabela local. A ficha
citava `123-124` pensando que eram as tabelas de catálogo; hoje essas linhas são `user_roles` e
`profiles`, ou seja, a lista já mudou de posição depois da curadoria original.

### 4. Risco de "aplicar pendências" recriar tabelas locais — **não se materializou**

Varredura de todas as 755 migrations ativas por `CREATE TABLE` de `products`, `categories`,
`color_groups`, `color_variations` ou `product_categories` trouxe 3 arquivos, e os 3 são falsos
positivos do grep:

| Arquivo | O que realmente cria |
| --- | --- |
| `20260109125132_…` | `color_groups`, `color_variations`, `color_nuances` — tabelas locais **legítimas** de cor do catálogo Promo |
| `20260503172408_…` | `product_categories` (junto de `singulares`, `cooperativas_parceiras`, `newsletter_subscribers`, `coupons`) |
| `20261130130000_adm39_…` | `industry_recommendations`, `industry_recommendation_products` |

Nenhuma recria `public.products` nem `public.categories`. A única referência remanescente a
`bitrix_clients` no repositório está em `migrations_archive/2025/20250103_schema_no_gamification.sql:211`,
arquivo **arquivado** e classificado como `superada` — inerte.

**Conclusão:** a divergência de ledger que a ficha descreve continua grande por desenho (o passivo é
histórico e o baseline não autoriza replay), mas o item que ela apontava como risco — tabelas locais de
catálogo recriadas e lista estática desatualizada — está encerrado.
