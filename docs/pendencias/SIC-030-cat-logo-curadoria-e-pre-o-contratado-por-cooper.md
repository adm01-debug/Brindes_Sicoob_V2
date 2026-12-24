# SIC-030 — Catálogo, curadoria e preço contratado por cooperativa

- Origem: 4. Catálogo da cooperativa (Fluxos Sicoob)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: G
- Impacto no negocio: toda cooperativa vê o mesmo catálogo sem preço negociado nem seleção própria.

## Estado real conferido

NAO IMPLEMENTADO antes desta entrega. Busca por `cooperative_catalog`, `preco_contratado`,
`preco_negociado` e `price_list` em `src/` e `supabase/` não retornava nada: não existia tabela,
hook, tela nem função de catálogo por cooperativa.

Infra reutilizada (já existia, não foi recriada):
- `public.cooperativas` (id, nome, codigo, cnpj, cidade, uf, is_active)
- `public.user_can_access_cooperativa(uuid)` — `20261122120000_pa_budget_full_lifecycle.sql:39`
- `public.is_gestor_compras()`, `public.update_updated_at_column()`
- padrão de configuração por cooperativa de SIC-141 —
  `20261224140000_sic141_parametros_operacionais_por_cooperativa.sql`

O catálogo de produtos em si **não** vive neste banco: vem de `src/lib/external-db.ts`
(`fetchPromobrindProducts`). Por isso a curadoria guarda só o `produto_id` (texto) do catálogo
externo e as diferenças em relação a ele.

## O que foi entregue

### Banco — `supabase/migrations/20261224223000_sic030_catalogo_e_preco_por_cooperativa.sql`
- tabela `public.sicoob_catalogo_cooperativa`
  (`cooperativa_id`, `produto_id text`, `produto_nome`, `preco_contratado numeric(12,2)`,
  `habilitado bool default true`, `quantidade_minima`, `observacao`, `criado_por`, timestamps)
- `UNIQUE (cooperativa_id, produto_id)` — upsert idempotente
- índice parcial em `habilitado = false` (o caminho quente é bloquear item, não listar bloqueados)
- trigger `updated_at` + `GRANT` + `RLS`:
  SELECT por `user_can_access_cooperativa(cooperativa_id)`;
  ALL por admin ou `is_gestor_compras() AND user_can_access_cooperativa(...)`
- `public.sicoob_catalogo_efetivo(p_cooperativa_id)` `SECURITY DEFINER`, `SET search_path = ''`,
  com a checagem de acesso dentro da função; `REVOKE ALL ... FROM PUBLIC, anon`

### Aplicação — curadoria é lista de exceções, não catálogo paralelo
- `src/hooks/sicoob/useCatalogoCooperativa.ts`
  - `useCuradoriaCooperativa(cooperativaId)` — leitura
  - `aplicarCuradoria(produtos, curadoria)` — função pura: remove `habilitado: false`,
    substitui `price` só quando `preco_contratado !== null`
  - `useSalvarCuradoria` (upsert em `cooperativa_id, produto_id`) e `useRemoverCuradoria`
- `src/pages/admin/AdminCatalogoCooperativaPage.tsx` — seleção de cooperativa, formulário
  (código do produto, nome opcional, preço contratado, switch de visibilidade), lista com remoção,
  estados de carregando/erro/vazio
- rota `/admin/catalogo-cooperativa` em `src/routes/config/admin.ts` e entrada RBAC em
  `src/lib/rbac/route-matrix.ts` (`AdminRoute`, `admin`, `mfaAal2: true`)
- `src/hooks/useCatalogState.ts` — `realProducts = aplicarCuradoria(produtosDoCatalogo, curadoria)`,
  usando `cooperativaId` do `useAuth()`

**Decisão de projeto:** sem linha na tabela = comportamento de hoje (preço de tabela, item visível).
Aplicar a migration numa cooperativa real **não muda nada** até alguém cadastrar a primeira exceção.
Isso é o que torna a entrega segura para uma cooperativa em produção.

### Testes
- `tests/lib/catalogo-cooperativa.test.ts` — 4/4 verde; trava o contrato
  "sem curadoria, catálogo intacto", o bloqueio de item e a troca de preço.

## O que NAO foi coberto

- **Vigência de preço** (preço contratado com data de início/fim). A auditoria citava vigência;
  o preço contratado hoje é um valor único por cooperativa. Vigência por período exige histórico
  de versões — fica para ficha própria, não cabe aqui.
- **Faixa por quantidade** (`quantidade_minima` existe na tabela e é gravável, mas o cálculo de
  preço do catálogo não usa escalonamento por quantidade) — o motor de preço atual é um valor por
  produto.
- **Tela de curadoria em massa** (importar/exportar lista de preços por CSV).
- Nenhum dado mock foi criado: a tela funciona contra a tabela real.

## Camadas afetadas

- banco (migration), hooks, página admin, roteamento, RBAC, catálogo público (filtro/preço)

## Regras de negocio

- Cooperativa só enxerga e edita a própria curadoria (`user_can_access_cooperativa`)
- Gestor de compras pode editar a curadoria da cooperativa a que pertence; admin edita qualquer uma
- Produto bloqueado some do catálogo daquela cooperativa; produto sem exceção segue o catálogo global

## Raio de impacto

- `useCatalogState` é usado pelo catálogo principal; a função é pura e, com curadoria vazia,
  devolve exatamente a lista de entrada (travado por teste)
- Nenhuma migração de dados: tabela nova, sem backfill

## Dependencias

- SIC-141 (padrão de configuração por cooperativa) — já na main
- Catálogo externo (`src/lib/external-db.ts`) para os `produto_id`

## Criterio de aceite

- [x] tabela de curadoria com RLS de acesso por cooperativa
- [x] preço contratado sobrescreve o preço de tabela no catálogo
- [x] produto pode ser escondido por cooperativa
- [x] tela admin para cadastrar e remover exceções
- [x] rota registrada e matriz RBAC atualizada
- [x] teste travando "sem curadoria nada muda"
- [ ] migration aplicada em produção — **NÃO VERIFICADO** (sem credencial Supabase nesta sessão)

## Estado final

- PRONTO (código) — migration pendente de aplicação.
- `npx tsc --noEmit -p tsconfig.app.json` limpo
- `npx eslint` nos arquivos tocados: 0 erros (só warnings herdados de `max-lines-per-function`)
- `npx vitest run tests/lib/catalogo-cooperativa.test.ts` → 4/4
- NÃO VERIFICADO: migration não aplicada, `sicoob_catalogo_efetivo` nunca executada, página admin
  nunca aberta num navegador autenticado.
