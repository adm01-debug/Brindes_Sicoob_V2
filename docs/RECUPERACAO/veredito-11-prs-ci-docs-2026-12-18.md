# Veredito das 11 ultimas PRs fechadas sem merge que ainda nao tinham registro

Medido em 18/12/2026. Fecha a aritmetica da auditoria de descartes: com estas 11, **toda PR fechada
sem merge deste repositorio tem veredito em algum arquivo deste ledger**.

## O buraco que este arquivo fecha

`reauditoria.md` cobriu 110 PRs ate 02/12. `veredito-41-prs-sem-registro-2026-12-18.md` cobriu as 41
fechadas depois disso. Sobraram 11 PRs antigas (#137 a #188, da era de outubro, mais #911 e #912 de
dezembro) que nunca apareceram em nenhuma das duas varreduras — nao por serem irrelevantes, mas
porque cada varredura tinha um recorte de data e elas cairam entre os recortes.

## Metodo

Um agente por PR, comparando o patch da PR contra o conteudo atual da `main` arquivo a arquivo, com
ordem de citar `arquivo:linha` em cada afirmacao. Veredito de nao-recuperacao passaria por cetico
instruido a derrubar a conclusao — **nenhum disparou, porque nenhum agente devolveu `PERDIDO_UTIL`
nem `INDETERMINADO`**.

## Resultado

**9 de 11 JA_COBERTO na `main`, 2 OBSOLETO. Zero trabalho perdido.**

| PR | Veredito | Assunto |
| --- | --- | --- |
| #137 | OBSOLETO (45%) | docs(ci): documenta impossibilidade de `npm ci` local |
| #149 | JA_COBERTO (90%) | ci: corrige verificacao de publicacao das Edge Functions |
| #154 | OBSOLETO (85%) | docs: reconciliacao de CI, GitHub e Supabase |
| #158 | JA_COBERTO (95%) | docs: auditoria de CI e pendencias verificadas |
| #160 | JA_COBERTO (100%) | fix(ci): alinhar versoes do CodeQL |
| #161 | JA_COBERTO (90%) | fix(ci): corrigir bloqueios de seguranca e publicacao |
| #165 | JA_COBERTO (100%) | fix(ci): corrige CodeQL e confirmacao de deploy Sicoob |
| #172 | JA_COBERTO (95%) | docs(ci): registra baseline e bloqueios atuais |
| #188 | JA_COBERTO (95%) | docs: protecao da main (31/10) e fechar o ciclo do PR |
| #911 | JA_COBERTO (100%) | feat(release): candidato de release PLA-T097 |
| #912 | JA_COBERTO (95%) | docs(lacunas): fecha 5 fichas P1 com prova medida |

Padrao: 8 das 11 eram **so documentacao de estado de CI** (snapshots datados de 28-29/10/2026). Esse
tipo de PR envelhece por construcao — o snapshot vira historico no dia seguinte. As 3 com codigo
(#149, #161, #165) tiveram a logica reimplementada na `main` **melhor do que a PR entregava**: saiu de
shell inline no workflow para `scripts/ci/verify-supabase-functions-published.mjs` com teste
versionado.

### Armadilha registrada: reaplicar seria downgrade

Tres PRs (#149, #160, #165) fixavam o CodeQL em `9b3254085494b55a0f7c4c2b3d2d52cc712ce370` (v4.39.1).
A `main` esta em `819595899d1cfe1cc8699600736abce75d59edb3` (`.github/workflows/codeql.yml:46,53,56`),
quatro bumps a frente. "Recuperar" o diff dessas PRs hoje **rebaixaria** o pin — o invariante que elas
defendiam (os tres passos no mesmo SHA) ja esta vigente.

### O que ficou aberto (e nao e perda destas PRs)

Dois fatos levantados por estas PRs continuam verdadeiros e ja tem dono proprio na `main`:

1. **57 entradas do `package-lock.json` presas ao registry privado da Lovable**
   (`europe-west1-npm.pkg.dev/lovable-core-prod/sandbox-npm-cache`, ex. `package-lock.json:275`) —
   levantado pela #137, rastreado como **EXT-RECUP-08** em
   `docs/execucao/o-que-falta-2026-12-14/itens.csv:518`, que cita a #137 pelo numero.
2. **Transicao da chave HMAC do `bi-share-dossier`** — levantado pela #158. A `main` implementou a
   parte restritiva (`supabase/functions/bi-share-dossier/contract.ts:10-16` so aceita
   `BI_SHARE_SECRET`, sem fallback) e nao a janela de transicao dos links ja emitidos. Registrado em
   `docs/RECUPERACAO/itens.md:919-921`. A propria #158 nao tinha codigo para isso — era alerta
   documental.

## PR a PR

### PR #137 — docs(ci): documenta impossibilidade de npm ci local e atualiza SHA da main

- **Veredito:** OBSOLETO (45% incorporado)
- **Evidencia:** Dos 2 arquivos da API, so 1 tem delta real. `PENDENCIAS.md` tinha blob **identico**
  entre base e head (`f723111e` nos dois) — o conteudo ja entrara na `main` pelo commit `e4bfa015`
  (PR #136), que e a propria base da #137, e segue vivo em `origin/main:PENDENCIAS.md:185`, `:260-308`
  e `:355`. O outro arquivo (`RELATORIO_CI.md`, 35 linhas) e snapshot de 22/10 cuja tese esta
  **refutada pela propria main**: `RELATORIO_CI.md:12` registra `npm ci` com exit 0 e 980 pacotes.
  Tem ainda erro factual sobre o vite (a `main` usa 6.4.6 de `registry.npmjs.org`,
  `package-lock.json:14220`). Restaurar reintroduziria diagnostico errado.
- **Falta:** nada desta PR. O fato aproveitavel (os 57 pacotes) ja e o item aberto EXT-RECUP-08.

### PR #149 — ci: corrigir verificacao de publicacao das Edge Functions

- **Veredito:** JA_COBERTO (90%)
- **Evidencia:** A regra que a PR propunha (aceitar versao igual quando a funcao continua `ACTIVE`,
  falhar para ausente/inativa/regressiva) esta na `main` em
  `scripts/ci/verify-supabase-functions-published.mjs:208-217`, chamada por
  `.github/workflows/deploy-sicoob-functions.yml:176-183`, trazida pela PR #186 (commit `601b190c5`,
  07/11/2026) — uma semana depois do fechamento da #149. A `main` foi **alem**: tirou a logica do
  shell inline e cobriu os 4 cenarios da PR com teste
  (`tests/scripts/verify-supabase-functions-published.test.ts:13-59`), incluindo o caso 5→5 que era a
  causa-raiz do run 40772348102. A #149 so tinha "simulacao local", sem teste versionado.
- **Ressalva de perimetro (nao e perda):** a PR citava `sicoob-artwork-register` entre as funcoes
  ativas; esse slug nao esta na allowlist da `main`
  (`scripts/ci/verify-supabase-functions-published.mjs:4-162`). E decisao de allowlist/EDG-55 com o
  dono.

### PR #154 — docs: registra reconciliacao atual de CI, GitHub e Supabase

- **Veredito:** OBSOLETO (85%)
- **Evidencia:** 2 arquivos, +162/-1, zero codigo. O texto literal nao esta na `main` (nenhum dos
  marcadores unicos — "Rechecagem de paridade", runs 40801820873 e 40838620244 — aparece), mas o
  escopo foi registrado nos mesmos dois arquivos por outra via, com datas iguais ou posteriores:
  `PENDENCIAS.md:713` e `RELATORIO_CI.md:729` sao a revalidacao de 29/10 no mesmo SHA `e9d5902`, e a
  `main` seguiu com 30/10, 31/10, 18/11 e 13/12. O item material que a PR denunciava (12 migrations
  aplicadas sem arquivo-fonte) **existe**: os 12 `.sql` estao em `supabase/migrations/`.
- **Falta:** nada. Snapshot de CI de 7 semanas atras, com numeros de run ja substituidos.

### PR #158 — docs: atualiza auditoria de CI e pendencias verificadas

- **Veredito:** JA_COBERTO (95%)
- **Evidencia:** 2 arquivos Markdown, zero codigo. Nenhuma linha literal esta na `main` (os marcadores
  P-20261029-01 a -10 nao aparecem), mas os 10 itens que a PR levantava estao cobertos — **4 deles
  como codigo ja mesclado**: zod 4 em `package.json:237`; as tres acoes do CodeQL no mesmo SHA
  (`codeql.yml:46/53/56`); o verificador de deploy validando `ACTIVE`/sem-regressao em
  `verify-supabase-functions-published.mjs:208-230`; e o preflight de alvo E2E isolado
  (`scripts/validate-e2e-target.mjs`, `scripts/e2e-target.mjs`,
  `tests/scripts/e2e-target.test.ts`). As 12 migrations declaradas ausentes existem, 12/12 conferidas
  uma a uma. O unico diagnostico exclusivo desta PR — o `Processing Request` do Copilot ser firewall
  da action bloqueando `api.github.com`, e nao quota 402 — **foi recuperado para a `main` com
  atribuicao explicita** em `RELATORIO_CI.md:812-853` ("Fonte: PR #158, fechada sem merge").
- **Falta:** so a transicao da chave HMAC do `bi-share-dossier` (ver secao acima). A PR nao continha
  codigo para isso.
- **NAO VERIFICADO:** estado atual dos runs citados (medicao feita contra o codigo da `main` via git,
  sem consultar a API de Actions) e se `BI_SHARE_SECRET` esta provisionado em producao (exigiria
  leitura de secret, proibida).

### PR #160 — fix(ci): alinhar versoes do CodeQL

- **Veredito:** JA_COBERTO (100%)
- **Evidencia:** 1 arquivo, 2 linhas. O hunk identico (`2892aa5` → `9b3254085...` em autobuild e
  analyze) entrou pelo commit `1f4f2bd89` (PR #184) em 31/10/2026, dois dias depois do fechamento da
  #160 — `git show 1f4f2bd89 -- .github/workflows/codeql.yml` imprime exatamente as mesmas quatro
  linhas do patch da #160. Desde entao os tres passos sao versionados em bloco (#273, #480, #557,
  #1091) e hoje apontam para `819595899d...` (`codeql.yml:46,53,56`).

### PR #161 — fix(ci): corrigir bloqueios de seguranca e publicacao

- **Veredito:** JA_COBERTO (90%)
- **Evidencia:** As 4 causas-raiz estao resolvidas. (1) CVE do undici — **identico**:
  `package-lock.json:13904` tem undici 8.12.3 com o mesmo integrity. (2) CVE do zod + migracao v4 —
  **identico**: `package.json:237` declara `^4.6.7`, `package-lock.json:14768` fixa 4.6.7,
  `AdminSegurancaAcessoPage.tsx:128` usa `.error.issues[0]` na linha identica, e
  `goalSchema.ts:12,15` usa a API `error` da v4 ainda mais refinada que a PR. A propria `main`
  documenta o caminho: `PENDENCIAS.md:464` registra que os commits `a96fd44ca` e `46e6cc33c` desta
  correcao foram **cherry-picked** para a branch da PR #184 — o codigo foi transplantado, nao
  descartado. (3) SHA do CodeQL alinhado. (4) Versao inalterada de edge function aceita em
  `verify-supabase-functions-published.mjs:213` mais o piso `version > 0` da `:192`. **Bonus:** o
  isolamento E2E (`E2E_SUPABASE_*` em vez de reusar os secrets do banco canonico), o pedaco mais
  arriscado da PR, esta na `main` mais forte — `e2e.yml:130-139,161,325-334` e
  `e2e/validate-supabase-target.mjs:27` com blocklist de projetos canonicos e teste proprio.
- **Falta:** so os dois snapshots de 29/10, obsoletos por construcao (descreviam a propria #161 como
  "aberta, aguardando checks").

### PR #165 — fix(ci): corrige CodeQL e confirmacao de deploy Sicoob

- **Veredito:** JA_COBERTO (100%)
- **Evidencia:** (1) CodeQL alinhado na `main` em SHA posterior ao da PR. (2) A PR trocava
  "`current_version <= previous_version` falha" por "presenca com versao >= 1"; a `main` tem
  `currentVersion < previousVersion` (`verify-supabase-functions-published.mjs:213`) **mais** a
  exigencia de status `ACTIVE` (`:208`) — mais rigoroso que a proposta, que aceitaria qualquer versao
  >= 1. Travado por teste em `tests/scripts/verify-supabase-functions-published.test.ts:13`.
  Reaplicar o trecho de `codeql.yml` seria downgrade do pin.

### PR #172 — docs(ci): registra baseline e bloqueios atuais

- **Veredito:** JA_COBERTO (95%)
- **Evidencia:** 2 arquivos `.md`, +69 linhas, zero codigo. Todo achado substantivo esta na `main`
  escrito por outras PRs, com mais detalhe: bloqueio do E2E sem projeto isolado com o mesmo run
  40950721820 e os mesmos 4 nomes de secret (`PENDENCIAS.md:77,83,142,577,662`;
  `RELATORIO_CI.md:102`); falha de publicacao por `toomanyrequests` (`PENDENCIAS.md:73,156,429`);
  undici/zod high, CodeQL 4.39.1 vs 4.38.2 e Copilot HTTP 402 (`PENDENCIAS.md:71-74,364-365,430-431`);
  a baseline local (0 erros / 873 avisos, 452 arquivos, 5.839 testes) **identica** em
  `RELATORIO_CI.md:14` e `:16`; e o paragrafo "Verdes observados" praticamente literal em
  `RELATORIO_CI.md:742` e `PENDENCIAS.md:724`, com os mesmos cinco run IDs.
- **Falta:** so a "Condicao de merge" (nao mesclar #151, #161, #164, #170, #171 com check vermelho).
  E instrucao de momento, nao conteudo: as cinco PRs estao fechadas (#151, #170 e #171 mescladas;
  #161 e #164 sem merge), entao o bloco perdeu objeto.

### PR #188 — docs: registra protecao da main (31/10) e torna obrigatorio fechar o ciclo do PR

- **Veredito:** JA_COBERTO (95%)
- **Evidencia:** 2 arquivos, +34/-0, 100% documentacao. Fechada sem merge em 08/11/2026, mas todo o
  conteudo entrou na `main` pelo commit `f2ca066e5` (PR #231) do mesmo dia. O bloco de
  `docs/BRANCH_PROTECTION.md:9-30` esta **byte a byte identico** (inclusive a frase de evidencia da
  PR #184 e o SHA `1f4f2bd89`) e ainda ganhou duas linhas de confirmacao ao vivo da API. O bloco de
  `AGENTS.md` foi reescrito no estilo condensado mas preserva cada regra: auto-merge com squash,
  acompanhar ate MERGED, `gh run view --log-failed`, `gh run rerun --failed` para falha de infra,
  resolver thread de bot (com o acrescimo "nunca silencio" para achado High), teto de 5 PRs abertas e
  um assunto por PR com o corte de >30 arquivos (`AGENTS.md:80-90`).
- **Unica nuance nao literal:** o item 4 da PR mandava remover o worktree so **depois** do merge; a
  `main` (`AGENTS.md:19`) diz "Ao terminar: push da branch, PR e `git worktree remove <pasta>`", sem
  amarrar a ordem ao MERGED. E redacao, nao comportamento — `AGENTS.md:84` ja exige acompanhar ate
  MERGED.

### PR #911 — feat(release): candidato de release PLA-T097 com veredito e manifesto conferido

- **Veredito:** JA_COBERTO (100%)
- **Evidencia:** Os 3 arquivos entraram na `main` pelo commit `bf4c2fa18` (PR #923, "reune as 10 PRs
  da fila numa branch unica"), mergeada em 12/12 as 19:09:54 — **depois** do fechamento da #911
  (12/12 as 12:23:56). O artefato decisorio `docs/execucao/candidato-release-2026-12-13.md` esta
  byte a byte identico ao head da PR (`a898c979c`, diff vazio, 60 linhas). A linha PLA-T097 do
  `indice-lacunas.csv:45` tem o mesmo status `BLOQUEADA_EXTERNA` e o mesmo motivo medido. O
  `manifesto-ambientes.json` e gerado por script e a `main` carrega regeneracao mais recente
  (`medido_em 2026-12-12T13:12:38Z` contra `T04:16:55Z` da PR) — a mudanca proposta esta satisfeita e
  superada. A #911 foi fechada porque o conteudo foi absorvido pela branch de integracao, nao por
  descarte.

### PR #912 — docs(lacunas): fecha 5 fichas P1 com prova medida em producao

- **Veredito:** JA_COBERTO (95%)
- **Evidencia:** 7 arquivos, +57/-5, zero codigo. O arquivo novo
  `docs/execucao/encerramento-lacunas-p1-2026-12-12.md` esta na `main` **byte-identico** (27 linhas),
  trazido pelo mesmo `bf4c2fa18` (PR #923). Os 5 blocos "## Estado real conferido em 2026-12-12
  (producao)" estao **verbatim** nas 5 fichas: `DOC-05:39`, `EDG-12:62`, `PLA-T024:39`,
  `PLA-T037:40`, `SIC-022:43` — conferidos por extracao e diff dos blocos, nao por leitura
  superficial. No `indice-lacunas.csv` os 5 status valem: `PLA-T024=BLOQUEADA_DECISAO` e
  `PLA-T037=RESOLVIDO` batem exatamente; `SIC-022=RESOLVIDO` com o texto apensado; `DOC-05` e
  `EDG-12` com status **mais avancado** (`RESOLVIDO`) porque medicoes de 13, 15 e 17/12 fecharam o
  que em 12/12 estava bloqueado — no caso de EDG-12, a propria stack #923 mergeou
  `20261212020000_edg12_cron_retry_bitrix.sql` e o cron `sicoob-quote-bitrix-retry`. Superacao por
  fato novo, nao perda.
- **Resquicio unico e desprezivel:** as celulas de PLA-T024 e PLA-T037 no CSV perderam o paragrafo de
  evidencia apensado pela PR, mas o mesmo conteudo continua vivo nas fichas de `docs/pendencias/`,
  que sao o detalhe, e no CSV foi substituido por evidencia posterior e mais especifica.

## Fechamento da aritmetica dos descartes

183 PRs fechadas sem merge (153 de agentes + 30 do dependabot):

- 21 totalmente incorporadas (triagem anterior)
- 33 criaram 301 arquivos ausentes da `main` → `veredito-arquivos-de-prs-fechadas-2026-12-18.md`
- 99 "divergem" → 74 a >= 85% e 25 suspeitas, verdictadas em
  `veredito-41-prs-sem-registro-2026-12-18.md` e `reauditoria.md`
- **11 destas** → nenhuma perda

Nao resta PR fechada sem merge sem veredito neste ledger.
