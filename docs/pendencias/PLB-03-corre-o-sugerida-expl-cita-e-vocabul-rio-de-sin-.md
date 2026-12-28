# PLB-03 — Correção sugerida explícita e vocabulário de sinônimos

- Origem: Catálogo e descoberta (Plano original, benchmark e backlog)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: M
- Impacto no negocio: buscas com termos do dia a dia da cooperativa voltam vazias ou trazem resultados trocados sem aviso.

## Estado real conferido

`grep -rn "quis dizer\|did_you" src` devolvia zero. A busca é tolerante a erro
(`rankProductSearchResults` usa Fuse com `threshold 0.4`), mas quando o termo não casa com
nada o usuário vê apenas "Nenhum resultado" — sem pista do que havia de errado — e repete a mesma
busca. Os dois lugares que mostram o vazio eram `EmptySearch` (`SmartSearchInput.tsx:336`) e
`CatalogEmptyState` (`CatalogContent.tsx:171`).

Não havia dicionário de sinônimos em lugar nenhum: `grep -rn "synonym\|sinonimo" src supabase`
achava só `expert-chat`.

## O que foi entregue

- `src/utils/search-suggestion.ts` — `sugerirCorrecao(termo, vocabulario, sinonimos)` puro:
  1. sinônimo exato do vocabulário aprovado (`SINONIMOS_DE_BUSCA`), traduzido para a **grafia real
     do catálogo** (o usuário vê "Caneca", não "caneca");
  2. senão, o termo do catálogo mais próximo por distância de Levenshtein (limite 1 para termos
     ≤5 letras, 2 acima), só aceito se existir no vocabulário.
  `original` é sempre exatamente o que foi digitado — nada é corrigido em silêncio.
- `src/hooks/useSearchSuggestion.ts` — só sugere quando a busca voltou vazia.
- `src/components/search/SugestaoDeBusca.tsx` — linha "Você quis dizer **X**?" com o termo digitado
  ao lado e o motivo; clicar refaz a busca.
- Ligado em `EmptySearch` (autocomplete) e `CatalogEmptyState` (catálogo), com o vocabulário vindo
  das **categorias e nomes reais** do catálogo (`useCatalogState` passou a expor `realProducts`).
- Termo que parece código de produto (`looksLikeProductCode`) nunca recebe sugestão: código errado
  tem número trocado, e sugerir levaria ao produto errado.

## O que NAO foi coberto

- **Os sinônimos não vêm da pesquisa com compradores** (PLB-54, ainda BLOQUEADA_EXTERNA). A lista
  inicial é um ponto de partida conservador; precisa ser revisada depois da pesquisa. Não é
  bloqueio funcional — o mecanismo e o vocabulário estão separados, trocar a lista é editar um objeto.
- Nenhum teste de UI: a prova é o teste unitário da função pura + typecheck + lint.

## Camadas afetadas

- `src/components/search/SmartSearchInput.tsx`
- `src/components/catalog/CatalogContent.tsx`
- `src/pages/Index.tsx`, `src/hooks/useCatalogState.ts`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- PLB-54 (pesquisa com compradores) para validar a lista de sinônimos

## Criterio de aceite

- [x] Busca vazia mostra "Você quis dizer…" preservando o termo digitado
- [x] A sugestão sempre existe no catálogo real
- [x] Termo que parece código não recebe sugestão
- [x] `npx vitest run tests/lib/search-suggestion.test.ts` → 5 passed

## Estado final

- **PRONTO** — commit `feat(plb-03)` nesta branch (PR #1235)
- NÃO VERIFICADO: comportamento visual no navegador (sem sessão autenticada nesta sessão).
