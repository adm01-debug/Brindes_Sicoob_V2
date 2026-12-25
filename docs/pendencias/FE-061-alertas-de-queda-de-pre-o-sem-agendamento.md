# FE-061 — Alertas de queda de preço sem agendamento

- Origem: 6. Favoritos e coleções (Frontend núcleo)
- Status auditoria: EM_REVISAO | Prioridade: P2 | Esforco: P
- Impacto no negocio: o vendedor nao era avisado de que um produto favoritado ficou mais barato.

## Correcao de 23/12/2026: a ficha anterior estava errada

A versao anterior deste arquivo dizia "IMPLEMENTADO — geracao de notificacao funcionando".
Medicao em producao (`cfmzkthhgliqelozlmwu`) provou o contrario: **nenhum alerta jamais foi gerado.**

| Tabela | Linhas | Relevante |
|---|---|---|
| `favorite_items` | 6 | **0** com `price_at_save` |
| `collection_items` | 0 | — |
| `collections` | 0 | — |
| `user_comparisons` | 0 | — |
| `price_history` | 0 | — |
| `workspace_notifications` | 26 | **0** de `favorites`, `collections` ou `price_drop` |

### Causa raiz

`favorites-watcher` e `collections-watcher` filtravam a origem na consulta:

```ts
.not("price_at_save", "is", null)   // todo favorito sem snapshot era descartado
```

Favorito/coleção sem snapshot — criado antes do quick-add gravar o preço, ou migrado do
localStorage sem esse campo — **nunca era lido**, nunca ganhava ponto base e nunca entrava
na comparação. O `if (!current || !item.price_at_save) continue;` logo abaixo fechava o
círculo: não era atraso de primeira execução, era **permanente**. Os 3 favoritos reais da
base estavam exatamente nesse estado.

### Correcao (PR #1189)

- Removido o filtro; todos os itens entram na leitura.
- Quem não tem snapshot recebe o preço de hoje como referência, gravado com
  `.is("price_at_save", null)` — nunca sobrescreve referência existente.
- O ciclo da semeadura ainda não alerta; do seguinte em diante, sim.
- A regra de comparação saiu do handler para `price-drop-core.ts`, com 10 testes.
- `collections-watcher` recebeu o mesmo tratamento (mesmo defeito).

## Estado real conferido (22-23/12/2026)

### O que JA funciona

- `supabase/migrations/20261201220000_agenda_watchers_de_preco.sql` (EDG-41) cria
  `dispatch_sicoob_price_watchers()`, cron `sicoob-price-watchers` as `40 5 * * *`, despachando
  as tres edges via `net.http_post` com `x-sicoob-internal-secret`. **Esta e a migration
  vigente em producao** — a chamada RPC devolve `3` (tres chamadas enfileiradas).
- `requireInternalService(req)` aceita exatamente esse header.
- Deteccao de queda >= 5% e insercao em `workspace_notifications` com `category: "favorites"`,
  `action_url: "/favoritos?filter=drops"` e dedupe de 24 h.
- Exibicao: `useWorkspaceNotifications.tsx` le `workspace_notifications` por `user_id`;
  o `user_id` gravado por cada edge e o do dono do favorito. Caminho de leitura sadio.

### Resolvido em 23/12/2026

`20261218240000_var102_crons_watchers_e_filas.sql` (VAR-102) **nao esta em producao** —
`run_process_queue` responde `PGRST202` (funcao inexistente). Se fosse aplicada como estava,
as mesmas tres edges passariam a ser agendadas **duas vezes** (despachante EDG-41 + jobs
individuais VAR-102). O dedupe de 24 h evitaria notificacao duplicada, mas seria carga dobrada
no catalogo externo, que tem teto de requisicoes.

Por isso a VAR-102 **nao sera aplicada como estava**. Foi substituida por
`20261223100000_var102_crons_watchers_e_filas_rede_seguranca.sql`, que nao cria job novo:
apenas confere que `sicoob-price-watchers` existe e o recria se alguem apagar no painel.
As outras cinco rotinas da redacao original ficam de fora por decisao ja medida em
`20261202013000` — `process-queue`, `process-scheduled-reports` e `cleanup-notifications`
sao redundantes com jobs vigentes. Prova de idempotencia (Postgres descartavel, 3 execucoes
seguidas): 4 jobs, `sicoob-price-watchers` nunca duplicado.

O arquivo antigo `20261218240000` permanece no repo como registro da analise, mas fica **fora
do allowlist** de proposito — o aplicador so executa o que esta em `TARGETS`.

### Ainda pendente

`src/hooks/useFavoriteLists.ts:498` — a migracao do localStorage continua gravando
`price_at_save` ausente. E uma segunda fonte de favoritos sem snapshot, que a semeadura
agora cobre no ciclo seguinte, mas o correto e gravar o snapshot na criacao.

## Camadas afetadas

- `supabase/functions/favorites-watcher/{index.ts,price-drop-core.ts,price-drop-core.test.ts}`
- `supabase/functions/collections-watcher/index.ts`
- `supabase/migrations/20261201220000_agenda_watchers_de_preco.sql` (EDG-41, vigente)
- `supabase/migrations/20261223100000_var102_crons_watchers_e_filas_rede_seguranca.sql`
  (VAR-102 revisada: rede de seguranca, sem job duplicado)
- `supabase/migrations/20261218240000_var102_crons_watchers_e_filas.sql` (redacao original,
  superada e fora do allowlist)
- `src/hooks/useWorkspaceNotifications.tsx` (leitura, sadia)
- `src/hooks/useFavoriteLists.ts:498` (migracao legada, pendente)

## Criterio de aceite

- os tres watchers rodam por cron diario. **OK** (EDG-41 em producao, RPC devolve 3).
- favorito sem snapshot passa a gerar alerta a partir do segundo ciclo. **OK no codigo** (#1189).
- a queda de preco gera notificacao no sino do usuario, com link para `/favoritos?filter=drops`.
  **PENDENTE de deploy + ciclo diario** — so verificavel apos publicar a edge.

## Prova de que a correcao funciona

- `deno check` limpo nas duas edges.
- `deno test --allow-all --no-check` (comando do CI) → **374 passed, 0 failed**.
- Reintroduzindo o filtro antigo, o teste de semeadura **falha** (9/10). Restaurado, 10/10.
  O teste pega a regressao.
