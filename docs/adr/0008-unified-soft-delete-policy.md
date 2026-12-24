# ADR 0008: Política Unificada de Soft-Delete

## Status
Aceita (parcial) — ver "Estado de aplicação" ao fim

## Contexto
Atualmente, diferentes módulos do sistema utilizam abordagens distintas para exclusão de dados. Alguns utilizam `DELETE` físico (Hard Delete), enquanto outros utilizam flags como `is_active` ou colunas `deleted_at` (Soft Delete). Esta inconsistência dificulta a auditoria, a conformidade com a LGPD e a integridade referencial.

## Decisão
Adotaremos uma política unificada de **Soft-Delete** para todas as entidades principais de negócio (Orçamentos, Pedidos, Clientes, Produtos).

### Padrão Técnico
1. **Coluna**: Todas as tabelas participantes devem ter a coluna `deleted_at TIMESTAMP WITH TIME ZONE`.
2. **Coluna Auxiliar**: Manteremos a coluna `is_active BOOLEAN DEFAULT TRUE` para controle operacional rápido, mas `deleted_at` será a fonte da verdade para exclusão lógica.
3. **Trigger**: Um trigger automático deve ser adicionado para garantir que, ao definir `deleted_at`, `is_active` seja definido como `false`.
4. **Filtragem**: 
   - Queries no frontend devem sempre filtrar `deleted_at IS NULL`.
   - RLS Policies devem ser atualizadas para esconder registros onde `deleted_at IS NOT NULL` por padrão, exceto para perfis de Auditoria/Admin.
5. **Hard Delete**: Permitido apenas para dados temporários, logs rotacionados ou após o período de retenção legal (ex: 5 anos).

## Consequências
- **Integridade**: Maior segurança contra exclusões acidentais.
- **Auditoria**: Histórico completo de quando um registro foi removido.
- **Performance**: Necessidade de índices parciais `WHERE deleted_at IS NULL` para manter a performance de busca.
- **Complexidade**: Necessidade de garantir que o Soft-Delete se propague para filhos (cascade lógico).


## Estado de aplicação (2026-12-06)

Verificado no banco de produção (`information_schema`/`pg_trigger`/`pg_policy`), não só no repo:

- **Colunas nas entidades principais**: `quotes` (`deleted_at` + `is_active`), `product_groups` e
  `profiles` seguem o padrão. `product_categories`, `product_components`,
  `product_component_locations` e `collection_items_trash`/`favorite_items_trash` têm `deleted_at`.
- **Trigger `deleted_at` → `is_active`**: aplicado em `quotes` (`sync_quotes_is_active`) e
  `product_groups` (`sync_groups_is_active`) via `sync_is_active_with_deleted_at()`. Em `profiles`
  **não há** esse trigger.
- **RLS escondendo excluído**: sim em `quotes` (`sicoob_merged_..._select` exige `deleted_at IS NULL`).
  `product_groups` e `profiles` filtram por `is_active`, dependendo do trigger acima para ficar coerente.
- **Clientes** (`crm_companies`) não têm `deleted_at` na base — a exclusão lógica de cliente acontece
  no espelho Bitrix (`bitrix_clients`), fora do escopo desta ADR.

Pendências reais desta ADR (não bloqueiam o uso atual): trigger de coerência em `profiles` e coluna
`deleted_at` nas tabelas de produto de catálogo quando a exclusão lógica passar a ser necessária lá.

## Complemento (2026-12-24) — DB-15

- Trigger de coerência aplicado também em `profiles` (`sync_profiles_is_active`), fechando a
  pendência acima.
- **Restauração**: as policies de SELECT escondem o excluído para todo mundo, inclusive admin, então
  o caminho de volta passou a ser explícito por RPC `SECURITY DEFINER` restrita a `admin`/`dev`
  (`listar_orcamentos_excluidos`, `restaurar_orcamento_excluido`) e tela `/admin/lixeira`.
- Continua faltando: lixeira para produtos/categorias, expurgo após a retenção e o motivo da
  exclusão.
