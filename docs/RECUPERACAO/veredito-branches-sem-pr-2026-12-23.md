# Veredito — branches remotas sem PR (23/12/2026)

> **Nota de integração (23/12/2026):** este veredito foi produzido contra `origin/main` `ca36a586a`.
> No momento do resgate o `main` já estava em `cda411dc4`, com as branches `computador_local`,
> `tmp/p1139`, `tmp/p1148` e `tmp/p1105` já mescladas (#1148, #1149, #1150). O objeto da triagem
> **já entrou**; a tabela abaixo fica como registro do raciocínio e da evidência byte a byte.
>
> Também já foi incorporado: `mockCrmSyncFail` (PR #1201), adaptado para a RPC `sync_quote_to_crm`.
> O `03-quote-blocked.spec.ts` da PR original **não** entrou: o `main` mantém `test.fixme` porque sem
> sessão o `crm-db-bridge` nunca é chamado e `expect(chamadas).toBeGreaterThan(0)` falharia sempre
> (e2e vermelho na run `51252939972`).

Escopo: as **1.314** branches remotas que não têm PR aberta. Desse total, **1.309** são refs de
arquivo já triadas (`arquivo/*`, `origin-arquivo/*`) e não entram aqui. Sobraram **5** candidatas,
todas analisadas byte a byte contra `origin/main` (`ca36a586a`).

Evidência: `git diff --name-only --no-renames origin/main...<branch>` + `git rev-parse <ref>:<path>`
por arquivo (SHA do blob, não diff textual — a detecção de rename produz nomes fantasma).

| Branch | Veredito | Evidência |
| --- | --- | --- |
| `computador_local` | **Obsoleta** — nada a recuperar | 0 commits à frente da `main`; ponteiro em `fe71c9b5a` (merge da #1179). |
| `tmp/p1139` | **Já incorporada** | A `main` tem o bloco idêntico "Simular cotas de IA por papel e isolamento do ator / `python3 scripts/qa/simular-cotas-ia.py`" em `ci.yml:174-175`. O único arquivo tocado é `ci.yml` e o diff é o próprio commit. |
| `tmp/p1148` | **Já incorporada (100%)** | 56 arquivos: 52 byte-idênticos; os 4 restantes têm a `main` **à frente** (`useCrmCompanies.ts` sem os hooks compat órfãos, `QuoteViewPage.tsx` com `quoteVersion`, `sicoob-ci.yml` com `simular-jornada-receita.py`, `automation.config.json` com a entrada QA-14). Os 5 arquivos de teste principais são byte-idênticos. |
| `tmp/p1105` | **Resgatada em parte** (ver abaixo) | 56 arquivos: 38 byte-idênticos, 18 só ruído de rename, 22 exclusivos da branch, 105 exclusivos da `main`. |
| `contexto` | **Do bot, não do projeto** | Ver seção própria. |

## `tmp/p1105` — o que voltou e o que ficou para trás

Resgatado (PR própria): `e2e/flows/p0/03-quote-blocked.spec.ts` + `e2e/flows/p0/_mocks.ts`.
O esqueleto `test.fixme` virou dois testes reais — o do `crm-db-bridge 503` já roda e assere que o
bridge foi de fato chamado (`chamadas > 0`), provando que a asserção não passa vazia. O helper era
`mockBitrixWebhookFail` apontando para a edge `sync-quote-bitrix`; como o pivô do CRM nativo trocou
esse caminho pela RPC `sync_quote_to_crm` (`src/services/quoteCrmSync.ts:50`), o helper foi renomeado
para `mockCrmSyncFail` e mira a RPC. Sem essa adaptação o mock interceptaria um nome que ninguém chama.

Não resgatado, com motivo:

- **22 arquivos exclusivos da branch**: 20 são código Bitrix24 que a `main` apagou de propósito no
  PLC-42 (`Bitrix24Tab`, `BitrixDealDialog`, `BitrixSyncPanel`, `BitrixSyncButton`,
  `SellerBitrixMapPanel`, `bitrixDealForm`, `useSellerBitrixMap`, `bitrixSyncService`, as edges
  `bitrix-sync` / `sync-quote-bitrix` / `sync-rules`, `retry-quote-bitrix-sync` e os testes deles).
  Trazer de volta seria regressão do pivô (ADR 0011).
- `supabase/functions/quote-sync/` — desativada desde 28/11 (`QUOTE_SYNC_DISABLED = true`), nunca teve
  chamador vivo no app e saiu da publicação em 14/12 (EDG-55); apagada em 21/12 (PLC-42). A `main` só
  mantém `deno.lock` do diretório.
- `public/ci-health.json` — snapshot de 07/12 gerado por `scripts/ci-health-snapshot.mjs`; a `main` já
  tem o arquivo atual na raiz (`ci-health.json`), que é o caminho lido por `src/pages/TestDashboard.tsx:13`.
- **105 arquivos exclusivos da `main`** incluem todo o CRM nativo (`CrmDealsPanel`, `CrmDealDialog`,
  `crmDealsService`, `useCrmDeals`, `useSellerCrmMap`, `tests/rls/crm-nativo.test.ts`) e 12 migrations
  posteriores — a branch é anterior ao pivô.

## `contexto` — branch do bot

Autoria `contexto[bot]`; **729 de 729** commits têm o subject `chore(contexto): N fonte(s) regerada(s)
@ main <sha> [skip ci]` — zero commits humanos ou de agente. A `main` está **20.329 commits à frente**
e a branch é gerada continuamente (último commit 23/12/2026 03:18 UTC), com 6.272 arquivos divergentes
fora de `docs/contexto/` por estar congelada em `main 71d515b`. É artefato automático, não trabalho
perdido. Não apago e não escrevo nela: é do robô que a gera, não minha para decidir.

## Deleção de branch

Nenhuma branch foi apagada neste veredito. Para apagar qualquer uma delas é preciso antes enviar a tag
`arquivo/<data>/<nome>` ao GitHub (regra de zero perda de trabalho).
