# scripts/release

Identidade do que está no ar e manifesto de referência dos ambientes.
Leia antes de alterar qualquer um dos dois arquivos.

## Por que existe

Até 02/12/2026 nada no artefato publicado dizia de qual commit ele saiu
(`grep -rn "COMMIT_SHA" src/ vite.config.ts vercel.json` não casava nada, não
havia `version.json`). Consequência prática: ninguém podia afirmar com prova
qual versão do portal o cliente estava usando, nem contra qual SHA uma
evidência tinha sido colhida — e **banco novo com tela antiga passava sem ser
detectado**, porque o Vercel publica a `main` sem esperar o CI.

Fecha as fichas PLA-T039 (SHA no artefato) e PLA-T001 (manifesto único de
referência e ambientes). PLA-T097 depende também de PLA-T095 (header servido
em `/`), que segue aberta.

## `build-version.mjs`

Resolve a identidade do build na ordem em que a informação é confiável:
`VERCEL_GIT_COMMIT_SHA` (publicador oficial) → `GITHUB_SHA` → `git rev-parse
HEAD` → `desconhecido`.

O campo `origem` faz parte do resultado de propósito: `desconhecido` num
artefato publicado é sinal de build fora do fluxo oficial.

```bash
node scripts/release/build-version.mjs     # imprime o JSON da identidade
```

`vite.config.ts` usa isso no plugin `sicoob-identidade-do-build`, que grava a
identidade em dois lugares do bundle — ambos checáveis de fora com um GET:

| Onde | Para quem |
| --- | --- |
| `dist/version.json` → `https://brindes-sicoob-v2.vercel.app/version.json` | script, CI, agente |
| `<meta name="build-sha">` / `build-ref` / `build-time` no `index.html` | quem está com a página aberta |

Nenhum código em `src/` referencia constante de build: o plugin escreve no
artefato, então a suíte do Vitest não precisa de `define` novo e nada no
aplicativo quebra se o SHA faltar.

**SHA de commit em repositório público não é segredo.** Não acrescente aqui
nada que venha de `.env`, de `secrets` ou de `integration_credentials`.

## `gerar-manifesto-ambientes.mjs`

Monta `docs/execucao/manifesto-ambientes.json` juntando o que estava decidido
em arquivos separados. **Todo valor vem de fonte versionada, nunca digitado no
script** — a única exceção é o bloco `publicador`, que reproduz a decisão de
08/11/2026 registrada em `docs/DEPLOYMENT.md`.

| Bloco | Fonte lida |
| --- | --- |
| `artefato_servido` | `build-version.mjs` |
| `banco.canonico` | `supabase/config.toml` |
| `banco.proibido_como_alvo_de_e2e` | `scripts/e2e-target.mjs` |
| `edges` | `scripts/ci/verify-supabase-functions-published.mjs` + `supabase/functions/` |
| `migrations` | `supabase/migrations/` + `scripts/db/apply-sicoob-migrations.mjs` |
| `estado_medido` | `inventario/estado/banco.json` (opcional) |

```bash
node scripts/release/gerar-manifesto-ambientes.mjs             # grava o manifesto
node scripts/release/gerar-manifesto-ambientes.mjs --conferir  # valida, sai 1 se divergir
```

### A regra de invalidação

`--conferir` sai com 1 quando o SHA do manifesto não é o do checkout. É isso
que impede apresentar como atual uma evidência colhida contra outra versão.
Use antes de afirmar "verificado em produção".

`proibido_como_alvo_de_e2e` **não** é a regra de escrita: migration no projeto
oficial é exatamente o fluxo esperado (`docs/agentes/banco.md`). O que aquela
lista proíbe é usar esses projetos como destino de ensaio. Os somente-leitura
de verdade estão em `somente_leitura_por_codigo`.

`medido_em` muda a cada execução — é artefato de medição com data, por isso
não existe check de CI que regere e compare o arquivo; o que o CI pode rodar
é `--conferir`.
