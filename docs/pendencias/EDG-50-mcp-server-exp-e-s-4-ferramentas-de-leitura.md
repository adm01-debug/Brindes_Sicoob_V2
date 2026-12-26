# EDG-50 — `mcp-server` expõe só 4 ferramentas de leitura

- Origem: MCP (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: assistentes de IA não respondem disponibilidade de produto, só listam orçamentos.

## Estado real conferido

A ficha dizia "NAO IMPLEMENTADO". O `mcp-server` tinha 5 ferramentas
(`list_quotes`, `get_quote`, `list_companies`, `list_recent_orders`, `ping`) e
anunciava dois escopos sem nenhuma ferramenta por trás: `products:read` e
`code:read`/`code:write`. A tela `McpTab.tsx:170-176` e o `secretImpactMap.ts:134-136`
descreviam `list_repo_files`, `read_repo_file` e `write_repo_file` como se
existissem — quem emitia a chave recebia o escopo e a ferramenta não existia.

## O que foi feito

**Catálogo e estoque — `search_products` (`products:read`).** Lê o catálogo
externo pelo `getReadOnlyCatalogClient` (o mesmo cliente de `visual-search` e
`semantic-search`), busca por nome/SKU/categoria e junta as variantes de
`product_variants` — a mesma fonte de `stock_quantity` que a tela de produto usa.
Produto sem variante aparece como indisponível em vez de sumir.

**Status de pedido — `get_order_status` (`orders:read`).** Aceita id ou número,
devolve status, entrega, rastreio, transportadora, previsão e total.
Não expõe `client_email`/`client_phone`: o resumo (`resumirPedido`) lista campo
por campo o que sai.

**Código-fonte — `list_repo_files`, `read_repo_file`, `write_repo_file`.**
Usam `GITHUB_TOKEN`/`GITHUB_REPO`/`GITHUB_DEFAULT_BRANCH` — as mesmas
credenciais que `github-credentials-test` já validava e a tela já pedia.

**Recorte por escopo de dados.** Cada ferramenta declara `{ scope, mode }` e passa
pelo gate central `authorizeTool`: chave sem o escopo recebe `MCP_SCOPE_MISSING`
com a lista de escopos que possui, e todo acesso (concedido, negado, erro) é
auditado em `admin_audit_log`.

## Regras de segurança (testadas)

- Caminho com `..`, absoluto ou com barra invertida é recusado — sem isso
  `../../.env` viraria leitura de qualquer secret do repositório.
- `write_repo_file` nunca escreve em `main`/`master`, em nenhuma forma
  (`refs/heads/main`, `MAIN`).
- Atualizar arquivo exige o `sha` atual: sem ele, o trabalho de outro agente
  seria sobrescrito em silêncio.
- Leitura limitada a 200 KB por arquivo.
- Busca de catálogo exige 2+ caracteres: busca vazia vira varredura do catálogo.
- `,`, `(` e `)` são removidos do termo — fecham o filtro `.or()` do PostgREST.

## Guarda contra regressão

`scripts/qa/check-mcp-scopes-coverage.mjs` cruza a lista de ferramentas
anunciada por escopo na UI com as registradas em `defineTool`, nos dois sentidos:
escopo que promete ferramenta inexistente e ferramenta que só roda com chave FULL.
Ligado ao `ci.yml` logo após a cobertura Realtime.

## Evidência

- `deno check index.ts` → exit 0.
- `deno test` em `mcp-server/` → **17/17** (`ferramentas.test.ts` 8, `codigo.test.ts` 9).
- Guarda: `ok: 10 ferramentas registradas, 7 escopos conferidos` (exit 0).
- **Prova negativa:** renomeando `search_products` para um typo, o guarda sai
  com exit 1 e nomeia os dois lados do problema; restaurado, exit 0.
- `actionlint .github/workflows/ci.yml` → exit 0.
- `vitest` em `tests/edge-functions/connection-test-mcp-real.test.ts` e
  `tests/admin/admin-route-contract.test.ts` → **12/12**.

## O que NÃO foi verificado

- A edge **não foi publicada**: o teto de funções do Supabase
  (`402 function.max_count`, EDG-55) continua bloqueando deploy.
- Nenhuma chamada real contra o catálogo externo nem contra a API do GitHub foi
  feita nesta sessão (sem credencial). O comportamento foi provado pelo módulo
  puro e pelo tipo, não contra o serviço.

## Dependencias

- EDG-55 (teto de funções) para o deploy valer.
- `GITHUB_TOKEN`, `GITHUB_REPO` e `GITHUB_DEFAULT_BRANCH` precisam existir em
  segredos para as tools de código funcionarem em runtime.

## Criterio de aceite

- [x] Ferramenta de catálogo/estoque respondendo disponibilidade por variante.
- [x] Ferramenta de status de pedido por id e por número.
- [x] Nenhum escopo anunciado sem ferramenta por trás.
- [x] Toda ferramenta nova coberta por escopo declarado e por auditoria.
- [ ] Publicada em produção (bloqueado por EDG-55).

## Estado final

- RESOLVIDO no código, com guarda de CI; pendente de deploy por EDG-55.
