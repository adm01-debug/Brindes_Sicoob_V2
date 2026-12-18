# SEC-187 — Redator de erro do gate de ledger vazava segredo em log publico

- Origem: Auditoria de PRs descartadas (18/12/2026) — PR #187, fechada sem merge; item ja listado como
  "A recuperar" no proprio `docs/RECUPERACAO/prs.md` e nunca executado
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: P
- Impacto no negocio: `Brindes_Sicoob_V2` e repositorio **publico**, e o log do Actions e publico com ele.
  Qualquer falha do gate de ledger imprimia a mensagem de erro, e o redator deixava passar URL de banco
  com senha, JWT, `sb_secret_*` e token pessoal. Um unico erro de conexao bastava para publicar
  credencial de producao.

## Estado real conferido (18/12/2026)

`scripts/db/check-migration-ledger-drift.mjs:161-170` (antes do fix) redigia duas coisas: `Bearer X` e
`(access|service|publishable|api)[_-]?key|token` seguido de `=`/`:`. O resultado vai para
`console.error` em `:310`, acionado por `.github/workflows/migration-ledger-drift.yml`.

Medido por execucao, 9 vetores, importando a funcao de verdade:

| vetor | redator da main | recuperado |
| --- | --- | --- |
| `Authorization: Bearer x SUPABASE_ACCESS_TOKEN=y` | redigido | redigido |
| `postgresql://user:senha@db.example/db` | **vazou** | redigido |
| `service_role_key=sb_secret_teste` | **vazou** | redigido |
| `eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc` (JWT) | **vazou** | redigido |
| `Basic dXNlcjpwYXNz=` | **vazou** | redigido |
| `sbp_0123456789abcdef0123` | **vazou** | redigido |
| `{"password": "minha-senha", "apikey":"abc123"}` | **vazou** | redigido |
| `https://...?apikey=sb_secret_vazado` | redigido | redigido |
| `secret=xyz` depois de quebra de linha | **vazou** | redigido |

**7 de 9 vazavam.** `service_role_key` escapava porque a alternacao so cobria `service[_-]?key`, nao
`service[_-]?role[_-]?key`; a URL inteira nunca foi tocada; e nao havia nada para JWT, `Basic`, `sbp_` ou
`password`.

## O que foi feito

Recuperado o redator que a **propria PR #187 ja tinha escrito** (`refs/remotes/pr/187`,
`scripts/db/check-migration-ledger-drift.mjs:185-196`): `Bearer`, `Basic`, JWT, `sb_secret`/
`sb_publishable`, `sbp_`, URL inteira e uma alternacao de palavras-chave bem mais larga, mais o colapso de
quebras de linha.

**Uma correcao sobre o original:** a PR ancorava a alternacao com `\b`, e com isso
`SUPABASE_ACCESS_TOKEN=x` **nao casava** — o `_` antes de `TOKEN` ja e caractere de palavra. Portado sem o
`\b`, senao o teste que ja existia (`tests/scenarios/migration-ledger.mjs:15-22`) passaria a falhar.

A assinatura continua devolvendo string (o call site usa em template literal), e o diagnostico e
preservado: `HTTP 401` continua aparecendo.

A ordem dos padroes e parte do fix: cada um substitui por um marcador `[...]`, e um padrao seguinte que
pare no espaco deixaria a cauda do marcador anterior no texto (`service_role_key=[redigido] Supabase
redigida]`). Os que engolem mais vem antes, e o ultimo aceita um marcador como valor.

## Evidencia verificada

- `node --test tests/scenarios/migration-ledger.mjs` → **16 passed** (8 casos novos, um por vetor, mais
  linha unica e entrada que nao e `Error`).
- `npm run test:scenarios` → **377 testes, 0 falha** (50 skip pre-existentes).
- Medicao direta dos 9 vetores contra as duas versoes da funcao: 7 vazamentos antes, 0 depois.
- `npx eslint` nos dois arquivos → limpo.
- O script continua executavel: `node scripts/db/check-migration-ledger-drift.mjs` sem token devolve
  `[ledger] Verificação indisponível (Error): Defina SUPABASE_ACCESS_TOKEN ou SUPABASE_DB_URL.` — causa
  preservada, sem segredo.

## Estado final

RESOLVIDO — o unico item que o ledger da PR #187 marcava como "A recuperar" foi executado.
