# Passagem de bastão — sessão de 01–02/12/2026

Índice e regra do ledger em [`README.md`](README.md).

O dono colou o mesmo pedido em duas sessões por engano, então **duas sessões trabalharam este
repositório ao mesmo tempo**. Este arquivo é o que a minha sessão mediu, decidiu e entregou, para
a outra continuar **sem refazer medição e sem reverter decisão sem ler o motivo**.

Tudo aqui é medido contra `origin/main` e contra o projeto oficial `cfmzkthhgliqelozlmwu`, com a
data ao lado. Onde não houve medição, está escrito que não houve.

## 1. O que entrou na `main` e está confirmado em produção

| PR | o que fecha | confirmação em produção |
|---|---|---|
| #568 | `minimatch`/`ws` saem das vulnerabilidades high | `check:npm-audit` → `SECURITY GATE PASSED` |
| #573 | `ChatInputBar` limpava `setTimeout` depois de desmontar | CI verde; corrige `ReferenceError: document is not defined` |
| #539 | trio legado de `catalog-client` restaurado para os 6 consumidores | `deno check` em `_shared` |
| #546 | ADM-27: fila de notificação despachada | migration aplicada (run 46771335182), `cron.job notification-queue-dispatch */5` ativo, ping da função **404 → 200** |
| #548 | ADM-19: flags com efeito real | `SYSTEM_FEATURES` com 2 chaves, as duas com leitor (`CartHeaderButton`/`MainLayout`/`SellerCartContext` e `SidebarReorganized.tsx:642`) |
| #577 | `search_path` e ACL das 4 SECURITY DEFINER de notificação | aplicada (run 46779826630); **SECURITY DEFINER sem `search_path`: 4 → 0**; `is_dnd_active()` segue executável por `authenticated` |
| #578 | zera os 108 erros de ESLint que deixaram a `main` vermelha | gate `Segurança, contratos e build` **`completed/success`** em `32be0a129`; o job imprime `ESLint gate — 0 erro(s) globais` |
| #582 | fecha os 2 buckets públicos indevidos | aplicadas (run 46781416865); **buckets públicos 3 → 1** (sobra `avatars`, intencional); `qa-evidences` com 0 policies de papel `public` |

Fechadas sem merge por mim, com evidência byte a byte no corpo de cada uma: **#547, #556, #558**
(redundantes). **Não reabrir** sem ler o comentário de fechamento.

## 2. O que está aberto ou empurrado e **ainda precisa de dono**

### PRs abertas minhas
- **[#581]** `claude/fix-e2e-identidade-user-261202-0120` — o `storageState` global do E2E nascia
  com `E2E_USER_EMAIL` enquanto `loginAs('user')` entrava com `E2E_VIEWER_EMAIL`: contas
  diferentes. Recupera `getUserCredentials` da **PR #148, fechada sem merge**, que resolve o par
  inteiro. Validado: 2 testes passam, `tscheck` 0, `eslint` 0. Os secrets `E2E_VIEWER_*` existem
  hoje no repositório, então a divergência é real, não hipotética.
- **[#584]** `claude/fix-webhook-assinatura-edg16-261202-0045` — **EDG-16**. `webhook-dispatcher`
  lia o segredo só de `Deno.env.get` e assinava `if (secret)`; como `/admin/conexoes` grava só o
  **nome** da referência e o valor vive em `integration_credentials`, a entrega saía **sem**
  `X-Signature-256`. Agora `resolveCredential` (banco → ambiente) e **fail-closed**: quem declara
  `secret_ref` exige segredo. `webhook-inbound` já era fail-closed mas lia só do ambiente, logo
  rejeitava tudo em silêncio. Decisão virou função pura `decidirAssinatura` com 5 testes Deno e
  **sensibilidade provada** (restaurando o comportamento antigo a suíte falha).
  Medido antes: `outbound_webhooks` 0, `webhook_deliveries` 0, `inbound_webhook_endpoints` 0 —
  nenhuma integração viva quebra. **Depois do merge precisa de `deploy-sicoob-functions.yml`
  (PUBLICAR)**; as duas funções já estão na allowlist e publicadas, então é atualização e não
  consome vaga do teto.

### Branches empurradas **sem PR** (fila estava no limite de 5) — não perder
- **`claude/docs-pendencias-estado-medido-261201-2200`** — esta documentação. Corrige o estado
  final de SIC-021, FE-001, SIC-026, PLA-T087, FE-005, DOC-02, DB-43, DOC-24, DB-01, PLC-24,
  QA-16, QA-62 e acrescenta a rechecagem datada no topo do `PENDENCIAS.md`.
- **`claude/ci-deno-testes-edge-261202-0030`** (commit `44992a500`) — o CI roda **5 dos 48**
  arquivos de teste Deno. Rodei todos: **41 passam**; 7 são de integração e pedem `FN_URL`.
  A branch troca as 5 linhas fixas por um laço com as 7 exclusões nomeadas e piso `total >= 41`
  para não degradar em silêncio. Flags: `--allow-env --allow-read
  --allow-net=0.0.0.0,127.0.0.1,localhost` (provei que nenhum dos 41 precisa de internet).
  Validação local: `arquivos=41`, `TODOS OK`. **É mudança de workflow: precisa do dono.**
- **`claude/chore-remove-quicktestlogin-etapa031-261201-2215`** (commit `46f2775c1`) — remove
  `src/components/auth/QuickTestLogin.tsx` (continha `VITE_SICOOB_TEST_USER_PASSWORD ||
  "password123"` e `pa@teste.com`), `src/services/encryption.ts` (fallback
  `'sicoob-fallback-secret-2026'`), as 5 linhas `VITE_SICOOB_TEST_*` de `src/vite-env.d.ts` e a
  entrada morta de `scripts/enterprise-dossier-builder.mjs`. Seguro: **0 importadores** (grep em
  `src/`, `tests/`, `e2e/`) e **nenhuma das 4 contas existe** em `auth.users` (14 usuários, zero
  casando).
- **`claude/test-sic021-verba-autoridade-261201-2140`** (commit `1b15d390d`) — 5 casos de cenário
  provados sensíveis, mas **redundantes**: `scripts/qa/simular-autoridade-verbas-sicoob.py` já
  cobre o mesmo no CI obrigatório. **Não abri PR de propósito.** Mantida só como registro.

### Branches sem PR e **sem registro** — auditadas em 02/12 às 15:10

Seis branches remotas tinham commit fora da `main`, nenhuma PR e nenhuma menção neste documento.
Auditei as seis pelo critério do dono (certeza antes de fechar). Método: `git log <alvo>..<branch>`
para contenção por commit e, para o que sobrou, `git diff origin/main...<branch>` com leitura das
linhas que a branch **somaria** à `main` — o SHA de cada uma fica registrado aqui, então nada se
perde mesmo que a branch seja apagada.

| branch | SHA | veredito |
| --- | --- | --- |
| `claude/feat-etapa9-manifesto-de-migrations-261202-1410` | `ec9face42f64` | **resolvida às 15:12: virou a [#607](https://github.com/adm01-debug/Brindes_Sicoob_V2/pull/607)**, aberta pela própria sessão depois que a #566 liberou vaga na fila — 676 arquivos de migration rotulados, os 73 do replay classificados, 42 restantes. **Não abrir outra PR a partir dela**, e não fechar a branch antes de a #607 mergear. |
| `claude/ci-codeql-4395-trio-261201-2115` | `3c78956e0a21` | redundante com a **#557**, que já está aberta: mesmo arquivo, mesmas 3 linhas, mesmo SHA alvo `915412ff`. Pode fechar. |
| `claude/dazzling-pascal-8fpt79` | `38e6ce285398` | conteúdo **byte a byte igual** na `main` nos 4 arquivos que toca. Pode fechar. |
| `claude/fix-adm19-allowlist-261201-2110` | `2324e6aca701` | ADM-19 está inteira na `main`, a migration `20261201091000_seed_feature_flags` está na allowlist **e no ledger**. O que a branch somaria é versão anterior: `import React` que a `main` já removeu, trecho de doc reescrito e `toast.error` antigo. Pode fechar. |
| `claude/fix-adm27-allowlists-261201-2105` | `dada5b213748` | ADM-27 está na `main`, migration `20261130210000` na allowlist e no ledger, e `dispatch-notification-queue` **já está na allowlist de publicação**. Só somaria um `toHaveLength(29)` desatualizado. Pode fechar. |
| `claude/fix-adm39-policy-allowlist-261201-2100` | `25e98403cee8` | **zero commits** que a branch da **#521** não tenha (`git log <521>..<esta>` vazio). O trabalho de ADM-39 está vivo na #521. Pode fechar. |

Nota sobre a #557: ela sobe os **três** passos do CodeQL juntos (`init`, `autobuild`, `analyze`
para `915412ff`), então não reintroduz a dessincronia que aquela branch tentava corrigir.

### DDL mesclado que não tem caminho para ser aplicado: zero recente

A checagem do bloco de 02/12 mede allowlist → ledger. Medi também o outro lado, que ela não cobre:
**`main` → allowlist**. Das 649 migrations da `main`, 195 estão no ledger de produção e 460 não;
dessas 460, **nenhuma é de novembro de 2026 em diante** — são o acervo histórico que a Etapa 9 está
rotulando. E das 84 entradas da allowlist de aplicação, **0** estão fora do ledger. Ou seja: não há
DDL recente mesclado e sem caminho para rodar.

### PRs de outras sessões que eu estava conduzindo
**#521** (ADM-39, curadoria de recomendações), **#557** (CodeQL 4.39.5), **#566** (aviso de
credencial alterada). Verdes, só esperando a vez na fila.

## 3. Medições que custam caro e **não precisam ser refeitas**

### Trabalho fora da `main` — varredura byte a byte (02/12)
Método: repositório des-encurtado (`git fetch --unshallow`, necessário porque a re-raiz de 11/11
deixa `merge-base` vazio em 498 branches) e, para cada ref, `merge-base` → arquivos que ela mudou
→ `git diff --quiet origin/main <ref> -- <esses arquivos>`. Diff vazio = conteúdo igual, byte a
byte.

- **603 branches remotas** e **577 PRs** (459 mergeadas, 110 fechadas sem merge, 8 abertas).
- 111 branches **contidas na `main`**, 20 sem mudança.
- Das 110 fechadas sem merge: **só 26** adicionaram arquivo que a `main` não tem — 143 arquivos,
  dos quais 39 em `src/`/`supabase/` e ~65 de teste.
- Os 65 arquivos de teste restantes foram **materializados sobre a `main` de hoje e executados um
  por um**: **63 falham** por export ou módulo que a `main` não tem (foram escritos contra a
  implementação da PR fechada, que a `main` resolveu por outro desenho).
- **Única perda real: a PR #148** → virou a #581.

### As "11 capacidades perdidas" de `capacidades.md` estão vencidas
Oito foram entregues depois de 19/11. Detalhe com evidência no bloco de reauditoria do
[`README.md`](README.md). Destaques: `src/` tem **0** chamadas de `confirm()` nativo (eram 20 em
19 arquivos) e `askConfirm` em 24; Kit Builder 13/13 fechadas; `createBrowserRouter` **já
migrado** (`src/App.tsx:9,101,193`), o que derruba o bloqueio de arquitetura citado em
`anexo-testes-orfaos.md`.

### Postura de segurança do banco (02/12)
| controle | estado |
|---|---|
| tabelas em `public` | 243 |
| sem RLS | **0** |
| com RLS e sem policy | **0** |
| SECURITY DEFINER sem `search_path` | **0** (eram 4) |
| views sem `security_invoker` | **0** |
| extensões em `public` | **0** |
| buckets públicos | **1**, intencional (eram 3) |
| DDL mergeado e **não** aplicado | **0** — as 80 entradas da allowlist estão todas no ledger (191 linhas); `comm -23` vazio |
| jobs de `cron` ativos com último `status = succeeded` | **22 de 22** |

### Edge functions — necessidade real por chamador
110 pastas no repo; **58 com chamador** (50 do front via `functions.invoke`, 9 de `cron`/`pg_net`,
4 de outra edge); **52 sem nenhum chamador**; 6 stubs que só devolvem 410.
**Corrigido em 02/12 às 14:40 — a allowlist de publicação tem 34 entradas, não 33** (a última,
`ownership-audit`, não tem a barra de continuação e caía fora da minha extração). Das 110 pastas,
108 são função de verdade e 98 estão publicadas. Medição completa em §7.6.

### Bloqueio de E2E, com exatidão
**0 variáveis** de Actions no repositório (então `E2E_SUPABASE_PROJECT_ID` e
`E2E_ALLOWED_PROJECT_ID` não existem em lugar nenhum). Dos 20 secrets, todas as credenciais de
usuário existem; **faltam** `E2E_SUPABASE_URL`, `E2E_SUPABASE_PUBLISHABLE_KEY` e
`E2E_SUPABASE_SERVICE_ROLE_KEY`. Ambientes: `construction` tem só `SUPABASE_ACCESS_TOKEN`;
`e2e-qa` e `e2e-staging` estão **vazios**.

## 4. Decisões tomadas — leia o motivo antes de reverter

- **PLA-T087: não escrever migration de backfill de verba.** Produção mostra
  `verba_reservada`/`verba_comprometida` em 0,00 com R$ 41.250 em voo, mas (a) a base é de
  construção — os 3 PAs e os 14 pedidos têm UUID `00000000-…`; (b) o ciclo inteiro é assegurado
  por `scripts/qa/simular-verba-lifecycle.py` no job obrigatório "Verba e aprovação
  transacionais", que afirma `waiting_approval → reservado 100,00`, `confirmed → comprometido
  100,00`, `completed → consumido 250,00`, idempotência, livro imutável e recusa por saldo
  insuficiente; (c) `UPDATE` direto de status é recusado por `validate_order_status_transition` e
  `guard_sicoob_approval_status_transition` — só as RPCs movem a posição, e são elas que lançam.
  O zero vem da reconciliação única de 23/11, que lançou a posição em voo como `consumido`.
  Backfill seria gravar número de fixture numa migration **imutável**. Detalhe na ficha
  `docs/pendencias/PLA-T087-ciclo-financeiro-da-verba.md`.
- **DB-19 não tem lacuna de código.** `src/pages/sicoob/orders/OrderDetailPage.tsx:99-100`
  interrompe a aprovação com toast quando `isOverBudget`, e os dois botões chamam a mesma ação; o
  gatilho só valida verba quando o pedido sai de `liberado`, então editar item de pedido `pending`
  não encosta na verba.
- **SIC-026 está localizado, não resolvido.** Nenhuma das 7 funções que leem `limite_alcada` toca
  em `quotes`, e nenhum dos 18 gatilhos da tabela valida alçada. O fix pertence a
  `save_quote_atomic_idempotent_attested` (é SECURITY DEFINER, o
  `aaa_guard_quote_governance_write` retorna cedo para o dono da tabela) — **não** a um gatilho
  novo.
- **EDG-32 é da outra sessão, e a minha branch foi apagada de propósito.** Eu ia acrescentar 3
  funções à lista `INERTES`, mas `migrate-helper` e `generate-mockup-nanobanana` já respondem 404:
  só `verify-email` qualifica. A versão da outra sessão é melhor (PR #585).
- **Teto de edge functions: não dá para resolver por API.** `GET /v1/organizations` devolve só a
  org `vercel_icfg_…` (12 projetos), sem `cfmzkthhgliqelozlmwu`; o projeto e a org
  `nvitzmpgluwjntwgcwcg` dão **403**. E a rota de cobrança **não existe**: numa org com acesso,
  `/v1/organizations/<org>/billing/subscription` → **404 "Cannot GET"**. É painel, e está com o
  dono. Não gaste tentativa com PAT novo.

## 5. Armadilhas operacionais medidas nesta sessão

1. **`strict: true` + `concurrency: cancel-in-progress` fazem duas sessões cancelarem o CI uma da
   outra.** Cada `update-branch` cancela o run anterior, e um job `cancelled` faz o `sicoob-gate`
   reprovar. Acordo com a outra sessão: **cada lado mantém só uma PR atualizada por vez**.
2. **`scripts/check-migration-immutability.mjs` compara contra a `origin/main` de agora.** Qualquer
   PR que ainda não integrou um merge que adicionou migration é acusada de ter **removido** aquela
   migration. Falha por base velha é falso positivo: atualize a branch em vez de investigar.
3. **Colisão de versão de migration é silenciosa.** A outra sessão tinha
   `20261201230000_agenda_followup_e_auditoria_de_dono.sql` com o **mesmo prefixo** da minha
   `20261201230000_pin_search_path_helpers_notificacao.sql`, que mergeou primeiro. O aplicador pula
   versão já no ledger, então a dela **nunca seria aplicada, sem erro**. Ela renomeou para
   `20261202013000` e acrescentou asserção de versão única. Varredura das 649 migrations: era a
   única.
4. **O gate de lint não pega regressão global numa PR.** Na PR a referência é `origin/<base>` e só
   os arquivos alterados; no push da `main` o checkout é raso, `HEAD^` não existe e cai no snapshot
   `.eslint-baseline.json` (`totalErrors: 0`), comparando tudo. Foi assim que a #551 passou verde
   como PR e deixou a `main` vermelha por 108 erros.
5. **Migration mergeada não se aplica sozinha.** A #572 de outra sessão mergeou com a migration na
   allowlist e **nunca foi aplicada** — nenhum job de watcher no `cron`. Eu disparei e fechei.
   Acordo: **cada sessão aplica a migration da própria PR assim que ela mergear, e avisa o número
   do run.**

## 6. O que depende do dono

1. **Subir o teto de edge functions** no painel da org `nvitzmpgluwjntwgcwcg` (o link vem do
   próprio erro `402 ... feature: function.max_count`). Necessidade medida: 58.
2. **Autorizar a PR do CI dos testes Deno** (`claude/ci-deno-testes-edge-261202-0030`).
3. **Configurar o Supabase isolado de E2E** (a variável e os 3 secrets do item 3 acima).
4. **`Supabase Preview`** segue vermelho na `main` e não é regressão nova: replay do histórico é
   estruturalmente impossível (71 tabelas criadas em mais de uma migration). Ou desliga a
   integração do Supabase no GitHub, ou autoriza exceção de imutabilidade. Ver `DB-01`/`PLC-24`.
5. **Autorizar a #590, que estende a allowlist de publicação de edges** (`.github/workflows/`,
   logo é decisão do dono; nenhuma das duas sessões mergeia). Sem ela, 30 das 48 funções que o
   front chama não têm caminho de publicação, e a correção de CORS da #596 fica em 2 de 11
   funções em produção. A #590 já leva as 9 que faltavam da #596 e mais `secrets-manager` da #595.
   Medição e lista exata em §7.3.

## 7. Medições de 02/12/2026, 12:00–12:40 UTC — não refazer

Tudo abaixo foi medido contra `origin/main` em `4f386a86d` e contra o projeto oficial
`cfmzkthhgliqelozlmwu`. Complementa o §3; onde contradiz ficha ou bloco antigo, **isto prevalece**.

### 7.1 Superfície front ↔ banco: zero quebra

| medida | resultado |
|---|---|
| RPCs chamadas por `.rpc(` em `src/` (81 nomes únicos) | **81 existem em `public` e todas com EXECUTE para `authenticated`**: `inexistentes = 0`, `sem_execute_authenticated = 0` |
| nomes usados em `.from(` em `src/` (175 únicos) | **nenhum alvo quebrado**. 166 são tabela/view em `public`; 8 são bucket de storage cujo nome o regex `[a-zA-Z0-9_]+` truncou no hífen (`mockup`→`mockup-art-files`, `personalization`→`personalization-images`, `qa`→`qa-evidences`, `sicoob`→`sicoob-order-documents`, `supplier`→`supplier-logos`, mais `avatars`, `exports`, `proposals`); `products` aparece só dentro de uma **string de documentação** em `src/components/admin/connections/DataSourceDebugTab.tsx:191`, não é query |
| buckets em `storage.buckets` | 14, **1 público** (`avatars`, intencional) — confirma o 3 → 1 da #582 |

### 7.2 Hardening de banco: os dois itens do bloco de 01/12 já estão fechados

- **SECURITY DEFINER sem `search_path` fixo em `public`/`private`: 0.** As 4 funções de notificação
  citadas no bloco de 01/12 (`get_unread_count`, `is_dnd_active(uuid)`,
  `mark_all_notifications_read`, `mark_notification_read`) estão com
  `search_path=pg_catalog, public`. A #577 resolveu; o bloco de 01/12 está vencido nesse ponto.
- **`get_industry_top_products(text[],integer,integer)`**: ACL hoje é
  `postgres / authenticated / service_role` — **sem `anon` e sem `PUBLIC`**. A causa única que
  deixava `compliance-audit` vermelho não existe mais no banco.
- Observação sem ação: as 4 funções de notificação acima **perderam o EXECUTE de `authenticated`**
  (sobrou `postgres` e `service_role`). Hoje não é regressão porque **nenhuma tem chamador** em
  `src/` nem em `supabase/functions/` — só a declaração de tipo em
  `src/integrations/supabase/types.ts:12599,12654,12764,12765`. Quem for ligar notificação na UI
  precisa do `GRANT EXECUTE ... TO authenticated` no mesmo PR, senão toma `permission denied`.

### 7.3 Buraco real: a allowlist de publicação não cobre o que o front chama

Medido com `scripts/check-edge-authorization.mjs` e com o loop `for function_name in` de
`.github/workflows/deploy-sicoob-functions.yml` (extração correta mais abaixo — a primeira que eu
fiz estava errada):

- 108 edges no FS, **108 no manifesto de autorização** (gate OK), 4 marcadas source-only
  (`e2e-auth-test`, `error-monitor`, `qa-block-monitor`, `sicoob-seed-debug`).
- **O loop de deploy da `main` em `4f386a86d` tem 34 entradas**, e `requiredFunctions` de
  `scripts/ci/verify-supabase-functions-published.mjs` tem as **mesmas 34**: `comm -3` entre os dois
  sai **vazio nas duas direções**. Não há divergência entre verificador e loop.
- **Medida oficial, por instrumento do repositório** (`npm run check:edge-allowlist:listar`, que
  entrou na `main` em 02/12 junto com a catraca `npm run check:edge-allowlist` contra
  `.edge-allowlist-baseline.json`): `110 funções no repositório, 63 invocadas pelo produto, 34
  publicáveis, 42 invocadas pelo front sem caminho de publicação (+1 só do E2E)`. **Use esse
  número**, não o meu: a `AGENTS.md` cita essa medição e vence `docs/`.
- A minha medição anterior dizia **30 de 48** e a base era mais estreita: `grep` de
  `functions.invoke(` só em `src/`, ou seja, sem as chamadas de `pg_cron` e sem as de edge para
  edge. O script conta as 63 do produto inteiro. As duas estão certas para o que mediram; a do
  script é a que vale porque é a que o CI reprova.
- Custo já concreto: a **#596** (CORS por requisição) mergeou tocando 11 edges e **9 delas estão
  fora da allowlist** (`block-ip-temporarily`, `force-global-logout`, `mcp-keys-issue`,
  `mcp-keys-revoke`, `mcp-keys-rotate`, `mcp-keys-update`, `ownership-repair`, `rls-matrix-export`,
  `step-up-verify`). O run de PUBLICAR das 12:13 (46878893573) cobriu `crm-db-bridge` e
  `ownership-audit`, que estavam dentro: **fix mergeado que não deploya**, em 9 de 11 funções.
- Somando as PRs de endurecimento de edge do dia (#580, #595, #596, com sobreposição nas
  `mcp-keys-*`), a outra sessão contou **20 funções** com correção mergeada e sem caminho de
  publicação, e levou todas para a #590 (allowlist 44 → 54 na branch dela, mais `secrets-manager`
  da #595). Esse número é medição dela, não minha — não refiz.
- Como essas funções **já estão publicadas**, entrar na allowlist é update de versão, não slot
  novo: não deve bater no teto `function.max_count`. A outra sessão pingou as 10 novas em produção
  e todas responderam 200, o que confirma isso.
- **Por que não abri PR:** a **#590** está aberta exatamente nesse bloco do mesmo arquivo, e
  AGENTS.md manda parar e avisar o dono quando há PR aberta nos mesmos arquivos. Repassei a
  medição à sessão que mantém a #590, que a incorporou.
- **Regra nova da `AGENTS.md` sobre isso:** entrar na allowlist é **mudança de perímetro de
  produção** — vai em lote, com o dono. A catraca reprova dívida nova, não a existente. Então a
  dívida das 42 não se resolve PR a PR por iniciativa de agente.

> **Correção do meu próprio erro, registrada de propósito.** Na primeira medição eu disse que o
> loop tinha **33** entradas, que **31** funções do front estavam fora, que **10** das 11 da #596
> estavam fora e que havia **divergência 34 ↔ 33** por causa de `ownership-audit`. Está tudo errado
> pela mesma causa: eu extraí a allowlist com `grep -oE '^\s+[a-z0-9-]+ \\$'`, que **exige a barra
> de continuação no fim da linha**. `ownership-audit` é a **última** entrada do loop
> (`deploy-sicoob-functions.yml:76`) e por isso não tem barra — o regex a descartou em silêncio, e
> o erro propagou para os quatro números. A outra sessão apontou, eu conferi a linha 76 e confirmei.
> Extração que funciona, para quem precisar repetir:
>
> ```bash
> git show origin/main:.github/workflows/deploy-sicoob-functions.yml \
>   | awk '/for function_name in/,/^ *do *$/' \
>   | sed -e 's/for function_name in//' -e 's/\\$//' -e '/^ *do *$/d' \
>   | tr -s ' \n' '\n' | grep -v '^$' | sort -u
> ```
>
> Lição que vale além deste caso: extração por regex de lista em YAML com continuação de linha
> perde a última entrada, e a perda é **silenciosa**. Conferir a contagem contra o arquivo aberto
> antes de publicar o número.

### 7.4 Medições da outra sessão, registradas como dela

Não refiz nenhuma destas; estão aqui para ninguém medir de novo. Autoria: a sessão que mantém a
#590, em 02/12 entre 13:10 e 13:50 UTC.

- **`SECURITY DEFINER` em `public`: 359 funções, `sem_proconfig = 0`,
  `proconfig_sem_searchpath = 0`.** Medição mais larga que a minha (eu medi só a existência do
  buraco, que deu zero); a conclusão é a mesma e agora tem o total.
- **Dominós do `Supabase Preview`:** 656 migrations no repo, 195 no ledger de produção, 461 nunca
  aplicadas, **73 travam o replay**; dessas 73, **13** têm todo objeto já existente em produção
  (arquiváveis com prova) e **60** referenciam objeto que produção não tem. Conclusão dela, que eu
  acho correta pelo raciocínio: **arquivar não deixa o check verde** — as 13 não resolvem porque as
  60 continuam falhando, e arquivar as 60 perderia trabalho, porque várias referenciam coisas que
  produção legitimamente não tem (`public.products` não existe no projeto oficial, porque produto
  vem do catálogo externo; idem `personalization_techniques` e `entity_versions`). A saída é
  baseline + reparo de ledger, e desligar preview branches é dashboard do dono: a Management API
  recusou com `account does not have the necessary privileges`.
- Ela também corrigiu dois falsos positivos próprios antes de fechar os números: contou
  `tabela for` vindo de **comentário** (a mesma classe de erro de extração que me pegou em §7.3) e
  marcou policies de `storage` como faltantes por filtrar `pg_policies` só em `public` (630 de 686).

### 7.8 O lote da allowlist: pronto, validado e **retido** por duas regras do dono (02/12, 16:00)

O dono autorizou o lote. A PR **não** foi aberta, por duas regras dele que valem mais que a
pressa — e as duas destravam quando a **#590** mergear:

1. **Limite de fila:** eu estou com **6 PRs abertas** (#599, #600, #601, #602, #604, #606) e a regra
   é não abrir nova acima de 5. "Esvaziar a fila tem prioridade sobre aumentá-la."
2. **PR aberta nos mesmos arquivos:** a #590 (de outra sessão) toca exatamente
   `deploy-sicoob-functions.yml`, `scripts/ci/verify-supabase-functions-published.mjs` e
   `.edge-allowlist-baseline.json`. A regra é parar e avisar.

**O patch está construído e validado** (commit local `28bf38af5`, branch
`claude/feat-allowlist-lote-64-261202-1600`, não empurrada). Resultado das checagens:

| checagem | resultado |
| --- | --- |
| catraca oficial `npm run check:edge-allowlist` | **de 42 para 0** invocadas pelo front sem caminho de publicação |
| as duas listas (laço do YAML ↔ `requiredFunctions`) | 97 e 97, mesmo conteúdo **e mesma ordem**, nenhuma duplicada |
| `tests/scripts/verify-supabase-functions-published.test.ts` | 9 de 9 |
| `npx eslint` nos arquivos tocados | limpo |
| `npm run typecheck:baseline` | 0 de 0 |

**São 63, não 64:** `e2e-cleanup` fica fora **de propósito**. É função de QA e o próprio repositório
diz, em `scripts/ci/check-edge-allowlist-coverage.mjs:94`, que publicá-la em produção "seria o erro
oposto". Das 98 `ACTIVE`, 97 passam a ter caminho de publicação.

**Receita para reconstruir o patch**, se esta sessão cair antes de a #590 mergear:

1. Lista = as 98 publicadas (`GET /v1/projects/cfmzkthhgliqelozlmwu/functions`) menos as 34 já na
   allowlist, menos `e2e-cleanup` → 63.
2. Inserir as 63 **depois** de `ownership-audit` nos dois lugares: no laço de
   `deploy-sicoob-functions.yml` (aí `ownership-audit` ganha a barra de continuação e a última nova
   fica sem) e em `requiredFunctions`. **A ordem tem de ser a mesma nos dois**, porque o teste
   compara com `toEqual`, não como conjunto.
3. `node scripts/ci/check-edge-allowlist-coverage.mjs --atualizar` para regravar o baseline.
4. Trocar `expect(requiredFunctions).toHaveLength(34)` por `97` no teste, com o motivo no comentário.

**Consequência a declarar no corpo da PR:** publicar `health-check` troca a sonda completa que roda
em produção pela sonda de liveness de 4 linhas do repositório. Esgotei o que dá para conferir daqui:
**nenhum arquivo de `src/`, `e2e/`, `tests/`, `scripts/` ou `supabase/` invoca a edge `health-check`**
— o único hit de `grep` era rótulo de timeout em `src/lib/external-db/health-check.ts:47`, cujo alvo
real é `external-db-bridge` —, **nenhum job de `cron` a chama** (consulta em `cron.job`), e os
endpoints de log da Management API não respondem a este token (`410` no removido, "table does not
exist" no atual). Resta a pergunta que só o dono responde: **monitor externo de uptime apontando para
`health-check`**. Se existir, deixa de ver degradação, porque nem `health-check` nem
`system-healthcheck` emitem 503 no repositório.

### 7.7 O que de fato bloqueia merge — e os dois vermelhos que **não** bloqueiam (02/12, 15:40)

Lista lida da proteção da `main` pela outra sessão (o meu token devolve `403 Resource not accessible
by integration` em `branches/main/protection`, e não há ruleset). **Conferência minha:** os 10 nomes
existem todos como check run na #604 — nenhum ausente, de 17 checks na PR.

Os **10 contextos obrigatórios**: `Gitleaks — Secret Scan`, `npm audit — CVE Scan`,
`Analyze (javascript-typescript)`, `Segurança, contratos e build`, `e2e`, `bundle-stats`,
`lighthouse`, `Verba e aprovação transacionais`, `Entrada e demonstração responsivas`,
`Validar origem confiável`. Mais: `strict=true`, `enforce_admins=true`,
`required_linear_history=true`, `required_conversation_resolution=true`,
`required_approving_review_count=0`, `dismiss_stale_reviews=true`.

**`sicoob-gate` não está na lista. `Supabase Preview` não está na lista.** Isso corrige duas crenças
que vinham guiando prioridade nesta sessão e nas anteriores:

1. O vermelho fabricado do `sicoob-gate` em run cancelado (4 PRs minhas hoje: #600, #601, #604,
   #606) **nunca bloqueou merge nenhum**. A evidência que me levou a isso antes da lista: a **#566
   mergeou** com `sicoob-gate: conclusion=null` no head dela. É dano cosmético — sinal morto, não
   bloqueio. Consertar o agregador continua valendo, mas é terceiro na fila, não primeiro.
2. O `Supabase Preview` vermelho **também não bloqueia**. Arquivar migrations não "destrava" nada;
   restaura um sinal de diagnóstico que hoje está permanentemente vermelho e por isso não informa.
   Mesmo motivo, mesma prioridade baixa.

**Armadilha de proteção de branch, para quem for consertar o gate:** job `skipped` **cria** check run
com conclusão `skipped`, e `skipped` **satisfaz** contexto obrigatório. Então trocar o `if:` do gate
para `!cancelled()` é seguro **só** porque `sicoob-gate` não é obrigatório hoje; se um dia entrar na
lista, esse mesmo diff passa a marcar verde um run que não testou nada. O aviso vai junto do diff.

**O que realmente trava, e onde gastar diagnóstico:** os 10 acima; `strict=true` (PR `behind` não
mergeia nem verde); conversa de bot não resolvida; histórico não linear. Nada mais. E note que
`Verba e aprovação transacionais` e `Entrada e demonstração responsivas` são obrigatórios
**diretamente** — são justamente os dois que o `cancel-in-progress` deixa `cancelled`. Em SHA
superado é inócuo; em re-run manual sobre o SHA atual, é o que travaria de verdade.

### 7.5 Armadilhas novas

1. **O gateway MCP de SQL devolve `{"statements": 0, "results": []}` quando a query retorna zero
   linhas** — comprovado com `SELECT 1 AS ok WHERE false`. Não é erro e não é query inválida.
   Toda checagem de "existe buraco?" deve ser escrita com `count(*)`/agregado, para a resposta
   vir numa linha e o zero ser uma medição e não um silêncio.
2. **Fila do Actions saturada com várias sessões ao mesmo tempo:** às 12:30 havia **33 runs
   `queued` e 22 `in_progress`**. CI de PR leva dezenas de minutos; não interprete `queued` longo
   como check travado nem re-rode por impaciência.
3. **Lista em YAML com continuação de linha engana regex.** A allowlist de
   `deploy-sicoob-functions.yml` tem a última entrada **sem** a barra `\`, então qualquer extração
   que exija a barra perde exatamente um item, sem erro. Foi assim que eu publiquei 33 em vez de
   34 e derivei três números errados a partir disso (§7.3 tem a correção e a extração que
   funciona). Conferir contagem de lista contra o arquivo aberto antes de publicar o número.

### 7.6 Auditoria completa do perímetro de publicação — todas as 64 edges fora da allowlist (02/12, 14:00–15:10 UTC)

Medição minha, com script próprio, para sustentar a autorização do dono sobre perímetro de
produção. **Limitação declarada: o artefato publicado é transpilado.** A garantia é por literal de
string e por nome de função declarada, nunca byte a byte — minificação renomeia variável local,
mas não altera o conteúdo de uma string.

Método: baixa `GET /v1/projects/cfmzkthhgliqelozlmwu/functions/<slug>/body`, extrai do código
versionado — **pelo parser do TypeScript, não por regex** — os símbolos declarados e os literais
de 12+ caracteres, e procura cada um **em bytes crus** no artefato. Especificador de import
(`npm:`, `jsr:`, `node:`, URL, caminho relativo) é descartado porque o bundle o resolve e ele não
sobrevive. **Literal ausente é sinal forte; símbolo ausente é indicativo** (o empacotador pode
renomear função local) — por isso as duas colunas são lidas separadas.

Dois erros de medição que esse caminho corrigiu, pela segunda e terceira vez no mesmo dia:

- **`strings` só emite ASCII.** Qualquer literal acentuado ("Não autorizado", "Sessão inválida")
  aparece como ausente em produção. Em `cnpj-lookup` isso fabricou 5 divergências de 6. Busca de
  bytes crus (`Buffer.includes`) é o caminho; `strings` serve para localizar, não para contar.
- **Uma coleta interrompida mede errado em silêncio.** `process-batch-export` saiu com 5 e 6
  módulos em duas linhas da mesma varredura; refeito duas vezes, deu 5 e 5 com bytes idênticos.

Estado medido da superfície publicada:

| medida | número | onde |
| --- | --- | --- |
| pastas de edge no repositório | 108 | `supabase/functions/` (as 110 entradas menos `graphify-out`, vazia, e `tests/`, que são testes Deno) |
| funções no painel de produção | 98, todas `ACTIVE` | `GET /v1/projects/.../functions` |
| funções publicadas sem pasta no repositório | **0** | nada órfão em produção |
| módulos `functions/*.ts` declarados pelos pacotes | 541 em **95** dos 98 | nenhum sem arquivo-fonte no repositório; **as outras 3 ficaram sem medir — ver a ressalva abaixo** |
| pastas no repositório nunca publicadas | 10 | `cleanup-novelties`, `e2e-auth-test`, `error-monitor`, `generate-mockup-nanobanana`, `migrate-helper`, `product-webhook`, `qa-block-monitor`, `quote-price-attestation`, `quote-public-view`, `sicoob-seed-debug` |
| tamanho da allowlist de publicação | **34** | `deploy-sicoob-functions.yml:43-76`, contado no arquivo aberto |
| da allowlist, publicadas | 34 de 34 | — |
| publicadas **fora** da allowlist | **64** | nenhum workflow consegue atualizá-las |

**Ressalva do meu próprio filtro, corrigida com a outra sessão.** Eu extraía os módulos exigindo o
prefixo `functions/`. Três pacotes declaram o módulo **sem** esse prefixo
(`collections-public-react/index.ts`, `comparisons-public-react/index.ts`,
`favorites-public-react/index.ts`), então a varredura registrou **0 módulos** para eles e, como 0 de 0
faltava, passaram por "limpos" quando na verdade **não foram medidos**. A cobertura correta do censo
de módulos é **95 de 98**, não 98 de 98.

Fui conferir as três pelo metadado da API, e o que apareceu importa mais que o censo:

| função | `version` | atualizada em | `entrypoint_path` |
| --- | --- | --- | --- |
| `collections-public-react` | 7 | 2026-09-28 | `file:///tmp/user_fn_cfmzkthhgliqelozlmwu_…/source/supabase/functions/…` |
| `comparisons-public-react` | 7 | 2026-09-28 | idem |
| `favorites-public-react` | 7 | 2026-09-28 | idem |
| `expert-chat` (controle) | 28 | 2026-12-02 | `file:///home/runner/work/Brindes_Sicoob_V2/…` |

O prefixo do `entrypoint_path` diz **como** a função subiu: `/home/runner/work/...` é o workflow do
repositório; `/tmp/user_fn_<projeto>_<uuid>/source/...` é publicação **fora do fluxo versionado**.
As três estão nessa segunda categoria e **paradas na versão 7 desde 28/09** — mais de dois meses.
Pela comparação por literal, as três **batem com o repositório**: 0 de 30, 0 de 26 e 0 de 30 literais
do código versionado faltando no artefato. Elas estão nas 64, então entrar na allowlist traz as três
de volta para o fluxo sancionado — é mais um motivo para o lote ser as 64.

**O que eu não consigo provar, e não vou afirmar:** que produção não tenha nada **a mais** que o
repositório. Medir o sentido inverso exige pareamento de literais dentro de bundle minificado, e o
pareamento quebra em `.replace(/'/g, …)` e afins — tentei e as 284 "divergências" que saíram eram
todas fragmento de código, não literal. A garantia aqui é de uma direção só: **todo literal do
repositório está no artefato publicado**.

**Byte não serve para *enumerar* módulo — e isso é limite do meu instrumento, não do pacote.**
Eu listava módulo varrendo bytes; o certo é ler a tabela de módulos do header do ESZIP. A prova está
no contexto cru em `expert-chat`:

```
…module\0…  package.json | AuthAdminApi.ts | vfs://17 | AuthClient…
```

São cadeias adjacentes com prefixo de tamanho e **sem separador**. Meu padrão leu através da
fronteira e inventou o "módulo" `package.jsonAuthAdminApi.ts`, que não é nome de arquivo nenhum.
Pelo mesmo mecanismo apareceram `i.ts`, `l.ts`, `e.ts`: conferido, **`i.ts` tem 0 ocorrência como
token** nos bytes — era fronteira lida errado. Pela leitura estrutural, `expert-chat` declara 725
entradas no header, das quais 15 são módulos do projeto, 2 são controle
(`---SUPABASE-ESZIP-VERSION-ESZIP---`, `---EDGE-RUNTIME-METADATA---`) e 708 têm esquema (`https:`,
`npm:`, `vfs:`).

Então os dois números valem, cada um para o seu instrumento: **95 de 98 para o meu censo por bytes**
(os três `*-public-react` deram `total=0`) e **98 de 98, 541 módulos, 0 sem arquivo no repositório**
para a leitura estrutural da outra sessão, que enxerga os três. Não é uma conta corrigindo a outra.
O que o meu instrumento mede bem é **presença de literal**, que é teste de subcadeia e por isso
imune a fronteira; o que ele não faz é **listar** módulo.

**As 64 foram todas medidas.** Nenhuma delas criaria função nova se entrasse na allowlist — todas
já existem em produção —, então **o teto de edge functions da org (o `402 feature:
function.max_count` de hoje) não bloqueia esta mudança de allowlist**. Resultado:

- **40 publicar é no-op:** zero literal e zero símbolo de diferença.
- **11 só divergem em símbolo**, e o símbolo diz o que é: `criarJson`, `criarJsonRes`,
  `criarJsonResponse` (resposta/CORS) e `limitarObjetoLivre`, `limitFilterName` (truncagem de
  entrada, o endurecimento da #580). São `block-ip-temporarily`, `force-global-logout`,
  `magic-up-score`, `market-intelligence-insights`, `mcp-keys-issue`, `mcp-keys-revoke`,
  `mcp-keys-rotate`, `mcp-keys-update`, `ownership-repair`, `rls-matrix-export`, `step-up-verify`
  — **todas já cobertas pela #590**, o que confirma a seleção dela.
- **13 mudam comportamento com literal ausente em produção**, cada uma com a dependência conferida:

| função | o que entra ao publicar | dependência | conferido em produção | coberta por |
| --- | --- | --- | --- | --- |
| `process-scheduled-reports` | `getScheduledReportOwnerFilter` e os motivos `acesso_revogado`, `provedor_email_nao_configurado`, `email_desatualizado`, `scheduled_report_owner_missing` | `scheduled_reports`, `user_roles`, `profiles` | as 3 tabelas e as 4 colunas existem | **nenhuma PR** |
| `sync-quote-bitrix` | `recordSuccessfulSync`, `externalId` e a gravação do resultado da sincronização | RPC `record_quote_bitrix_sync` | existe (`pg_proc`) | **nenhuma PR** |
| `health-check` | `createLivenessResponse` e os cabeçalhos `GET, OPTIONS` / `Cache-Control` / charset | nenhuma | — | **nenhuma PR** |
| `rls-audit` | classificação de erro `query_failed` | nenhuma | — | **nenhuma PR** |
| `github-fix-config` | classificação de erro `internal_error` | nenhuma | — | **nenhuma PR** |
| `sicoob-seed` | `sicoob_centrais`, seleção `user_id,role`, `operation_failed` | só semeadura | — | **nenhuma PR** |
| `manage-users` | `normalizeRole`, `targetRoleOf` e auditoria de `user.update_email` / `user.update_password` | nenhuma | — | lote desta sessão |
| `connections-hub-audit` | `probeEdgeFunction`, `classifyEdgeProbe`, `isCronEvidenceHealthy`, os 4 `trg_dispatch_webhook_*` e a RPC de evidência | RPC `get_connections_hub_operational_evidence` | existe (`pg_proc`) | lote desta sessão |
| `bi-share-dossier` | `resolveBiShareSecret` e 503 explícito quando o segredo falta | segredo `BI_SHARE_SECRET` | configurado (22 secrets do projeto) | lote desta sessão |
| `visual-search` | acrescenta **só** `sale_price` à lista de colunas do catálogo | `products.sale_price` no catálogo externo | o `external-db-bridge` **publicado** já consulta `sale_price` (6 ocorrências) | lote desta sessão |
| `admin-audit-hook` | literal de log `[admin-audit-hook] request_failed` | nenhuma | — | lote desta sessão |
| `generate-ad-image` | limites de entrada `campaignBrief exceeds 20000 characters` e `batchVariant exceeds 8000 characters` | nenhuma | — | #590 |
| `analyze-logo-colors` | validação `Empty image body` | nenhuma | — | #590 |

**O que isto encontrou e nenhuma PR cobria — não perder:**

1. **`process-scheduled-reports`** é o mais grave para o negócio. O código mesclado para de enviar
   o relatório agendado quando o dono do agendamento perdeu acesso, quando o e-mail está
   desatualizado ou quando o provedor não está configurado. **Nada disso está em produção**: o
   worker publicado é a versão anterior, sem esse filtro. Ou seja, relatório agendado pode seguir
   saindo para quem teve acesso revogado.
2. **`sync-quote-bitrix`** não grava o resultado da sincronização em produção — a RPC
   `record_quote_bitrix_sync` existe no banco e a chamada existe no repositório, mas o artefato
   publicado não a contém. O estado de sincronização do orçamento com o Bitrix fica sem lastro.
3. `health-check`, `rls-audit`, `github-fix-config` e `sicoob-seed` divergem só em cabeçalho,
   classificação de erro ou semeadura — risco baixo, mas entram no mesmo lote porque o custo de
   deixá-las fora é o próximo agente redescobrir isto.

**Correção de 15:15 — a conclusão anterior desta seção estava incompleta e eu a retiro.** Eu media
uma direção só: literal do repositório presente no artefato. A outra sessão mediu o sentido inverso
com ferramenta própria e achou **valor vivo em produção sem arquivo no repositório** em 8 funções.
Conferi duas por conta própria, por busca de bytes no artefato e `git grep` na `main`:

| literal | em produção | em qualquer arquivo da `main` |
| --- | --- | --- |
| `"Relatório de Orçamentos"` (`process-scheduled-reports`) | **sim** | **nenhum** |
| `"Relatório de Pedidos"` (`process-scheduled-reports`) | **sim** | **nenhum** |
| `sicoob_pa`, `sicoob_singular`, `sicoob_central`, `sicoob_gestor` (`sicoob-seed`) | **sim** | só em `docs/`, **nenhum no seed** |

Ou seja: **publicar a partir do repositório apaga comportamento que só existe em produção.** No
`process-scheduled-reports` isso é uma troca, não um ganho puro — entra o filtro de acesso revogado
e **sai o título atual do e-mail agendado**. No `sicoob-seed`, saem os quatro nomes de papel que o
seed do repositório não cria.

Conclusão revista, em dois lotes — **e os 8 casos foram abertos um por um, com o valor na mão**:

| função | valor que só existe em produção | leitura depois de abrir |
| --- | --- | --- |
| `process-scheduled-reports` | `"Relatório de Orçamentos"`, `"Relatório de Pedidos"` e duas listas de SELECT | **falso positivo, com uma mudança visível.** O repositório moveu os dados para `_shared/scheduled-report-data.ts` (583 linhas), que seleciona **mais** colunas (`quote_number, client_name, client_company, status, total, created_at`) e lê **duas** fontes de pedido (`orders` e `sicoob_orders`, com `source_quote_snapshot`); produção tem a versão antiga e mais estreita. O assunto saiu de título fixo para `` `Relatório — ${report.report_name}` `` (`index.ts:106`). Publicar **amplia o conteúdo**; o que muda de fato é o texto do assunto. |
| `sicoob-seed` | `sicoob_pa`, `sicoob_singular`, `sicoob_central`, `sicoob_gestor` | **falso positivo — e produção é que está quebrada.** O enum de papel do banco contém `supervisor, gestor_compras, gerente_pa, comprador_pac, comprador_singular` e **não contém nenhum dos quatro `sicoob_*`**. O seed do repositório usa os nomes válidos (`index.ts:27,35,43,51`). Os quatro são resíduo de antes de uma renomeação de papel e o banco de hoje os recusaria. Publicar **conserta** o seed. |
| `visual-search` | `id, name, sku, category_name, subcategory, description, price, colors, materials, tags, images` | **falso positivo.** Conferido coluna por coluna: as 11 de produção estão todas nas 12 do repositório, que só acrescenta `sale_price`. Superconjunto — publicar amplia. |
| `health-check` | `"No credentials"` | **falso positivo.** Produção roda a sonda completa antiga; o repositório tem 4 linhas de liveness de propósito, porque **a sonda completa virou `system-healthcheck`** (128 linhas), é ela que o front chama (`src/lib/cloud-status.ts:137`) e ela está idêntica em produção. Nenhum consumidor lê `checks.external_db`. |
| `bi-share-dossier` | `"Server not configured (missing secret)"`, `"[bi-share-dossier] error"` | **falso positivo.** O repositório diz o mesmo com mais precisão: `"BI_SHARE_SECRET is not configured"` e `"[bi-share-dossier] request failed"`. |
| `connection-tester` | `"history insert failed"`, `"auto-upsert failed"`, `"history insert failed (auto)"` | **falso positivo.** O repositório trocou mensagem solta por classe de erro tipada, `ConnectionTestPersistenceError("history" \| "connection", …)` (`_shared/connection-test-runner.ts:71,276,322`). Mesma informação, estruturada. |
| `admin-audit-hook` | `"authorization, x-client-info, apikey, content-type, traceparent"` | **falso positivo.** `_shared/cors.ts:30` permite esses **e mais** (`tracestate`, `baggage`). |
| `connections-hub-audit` | `retry_failed_webhook_deliveries`, `cleanup_webhook_logs` e 3 rótulos de estado | **falso positivo.** Produção audita nome de função; o repositório audita nome de job do `pg_cron` (`index.ts:55-58`). Mesma capacidade, nome corrigido. |

**Depois de abrir os 8, o lote B ficou vazio: as 64 podem entrar na allowlist.** Nenhum dos 8
"valores vivos sem fonte" é capacidade a preservar — são superconjunto (2), renomeação de alvo
auditado (1), string que virou tipo (1), mensagem reescrita (1), capacidade movida para outro slug
(1), versão antiga e mais estreita do mesmo relatório (1) e nome de papel que o banco **já não
aceita** (1).

**Varredura numérica, feita pela outra sessão e conferida por mim.** Literal numérico atravessa a
transpilação igual a literal entre aspas, então ela mediu também os números de 3+ dígitos nos 541
módulos. Resultado: **nenhum caso novo** — os 2 números vivos sem fonte caem dentro das 8 já
conhecidas. Conferi os dois:

- `process-scheduled-reports`, o `100`: produção faz `.limit(100)` inline; o repositório tem
  `const ROW_LIMIT = 100` (`_shared/scheduled-report-data.ts:19`). **Mesmo limite, agora nomeado** —
  o literal "falta" porque virou constante. O repositório ainda acrescenta `SCAN_LIMIT = 5000` e um
  `.limit(2000)`.
- `health-check`, o `503`: aqui há uma consequência a declarar, e com o escopo exato. O repositório
  responde 204/405/200 no `health-check` e 405/200/**500** no `system-healthcheck`: **nenhuma das
  duas funções de sonda emite 503**. Isso **não** quer dizer que o código 503 falte no repositório:
  ele aparece em **33 arquivos** de edge (`grep -rl '503' supabase/functions --include='*.ts' | grep
  -v '\.test\.'`), inclusive na infraestrutura compartilhada — `_shared/circuit-breaker.ts`,
  `_shared/external-fetch.ts`, `_shared/retry-backoff.ts`, `_shared/internal-service-auth.ts` — e no
  próprio `process-scheduled-reports/index.ts:143`, que devolve 503 quando todos os agendamentos
  foram bloqueados. 503 é vocabulário comum do repositório; **a ausência nas duas sondas é
  específica, não acidental**. Das duas funções que a varredura numérica apontou, só o
  `health-check` tem pergunta aberta. O front não
  distingue (chama por `functions.invoke`, que trata qualquer não-2xx como erro —
  `src/lib/cloud-status.ts:137`), então para o produto é indiferente. **Mas um monitor externo de
  uptime que dependa de 503 não aparece no repositório** — se existir, deixa de ver degradação. É a
  única pergunta do lote que o repositório não consegue responder sozinho.

**A única mudança visível ao usuário em todo o lote** é o assunto do e-mail de relatório agendado:
de `"Relatório de Orçamentos"` / `"Relatório de Pedidos"` para `Relatório — <nome do relatório>`.
Vale avisar o dono; não é perda de função.

**Por que a conclusão voltou a ser 64 e isso não é recuo:** a primeira vez eu disse 64 sem ter
medido o sentido inverso; aí a medição da outra sessão apontou 8 casos e eu reduzi para 58, depois
para 62; agora os 8 foram **abertos um por um** e explicados. É o mesmo número com evidência
diferente — antes era suposição, agora é caso fechado.

**O lote B é piso, não teto.** A medição do sentido inverso enxerga só literal entre aspas, então
valor trocado dentro de template literal, ou número solto, escapa das duas ferramentas. Pode haver
mais que 6; não há como afirmar que são só 6.

**Lição de método, a quarta do dia:** medir uma direção e concluir sobre as duas. "Todo literal do
repositório está no artefato" **não implica** "o artefato não tem nada além do repositório". As duas
perguntas precisam de duas medições — e cada instrumento tem que ser usado para o que ele mede:
bytes para presença de literal, header do ESZIP para lista de módulos.

Não conferido: as colunas do catálogo externo `doufsxqlfjyuvxuezpln` por introspecção direta — a
Management API respondeu `403 account does not have the necessary privileges` para esse projeto.
A evidência de `sale_price` é por caminho de produção em uso, não por `information_schema`.
