# Auditoria das branches órfãs — 2026-12-05

Objetivo: garantir que **nenhum trabalho de agente de IA fique perdido**, nem em branch nem em PR.
Método: comparação **arquivo a arquivo** (`git rev-parse origin/main:<f>` x `origin/<b>:<f>`) e,
quando diferente, **linha a linha** (cada linha `+` do diff da branch procurada no arquivo da `main`),
para separar **trabalho não incorporado** de **evolução posterior da `main`**.

## Resultado

- 23 branches estavam sem PR aberta. Todas tiveram o conteúdo preservado em tag
  `arquivo/20261205/<nome>` (push para o remoto) **antes** da exclusão da branch.
- Nenhuma delas continha trabalho pendente: ou o código já está na `main`, ou a `main` traz
  versão **estritamente melhor**, ou a branch era uma **reversão/downgrade** que não deve voltar.

## Veredito por branch

| Branch | Veredito | Evidência |
| --- | --- | --- |
| `chore-vereditos-frontend-nucleo-261130-0730` | já na `main` | diff contra o merge-base: vazio |
| `feat-fe110-ciclo-vida-kit-261130-0930` | já na `main` | diff vazio |
| `feat-fe161-passkeys-supabase-261130-1540` | já na `main` | diff vazio |
| `fix-fe021-chips-categoria-261130-0815` | já na `main` | diff vazio |
| `fix-fe091-aplicar-filtros-261130-0900` | já na `main` | diff vazio |
| `test-pla-t051-simulacoes-no-ci-041204-1720` | já na `main` | diff vazio (QA-51 entrou pela #643) |
| `dazzling-pascal-8fpt79` | já na `main` | 0 linhas faltando em todos os arquivos |
| `feat-adm35-lembrete-sazonal-261205-0100` | já na `main` | 0/N linhas faltando |
| `fix-adm19-allowlist-261201-2110` | já na `main` | 0/N linhas faltando |
| `fix-adm27-allowlists-261201-2105` | já na `main` | só 1 linha de teste difere (evolução da `main`) |
| `fix-adm39-policy-allowlist-261201-2100` | já na `main` | 0/N linhas faltando |
| `fix-pla-t009-proveniencia-evidencias-261204-0450` | já na `main` | todos os arquivos idênticos |
| `test-sic021-verba-autoridade-261201-2140` | já na `main` | arquivos idênticos |
| `feat-comparador-fonte-edge-261202-1458` | `main` é superset | 441 linhas com bearer token/`curl()` já na `main` |
| `feat-autosave-origem-261204-0305` | já na `main` | `salvoNoServidor` presente na `main` |
| `fix-qa03-rls-contra-banco-261204-0230` | já na `main` | 0/5 linhas faltando (baseline) |
| `fix-pla-t035-chave-criacao-persistente-261204-0530` | já na `main` | `quote-create-key.ts` e `idempotencyKeyRef` na `main` |
| `ci-codeql-4395-trio-261201-2115` | já na `main` | 3 actions pinadas; a #557 atualiza a versão |
| `ci-deno-testes-edge-261202-0030` | já na `main` | `ci.yml` roda `npm run test:edge` (via #644) |
| `fix-acl-industry-top-products-261201-2010` | substituída | `20261201210000_revogar_public_do_get_industry_top_products.sql` é estritamente melhor (preflight + 4 asserts) |
| `fix-simulador-pre-carga-orcamento-041205-1400` | já na `main` | `simulationData` já é o contrato; teste FE-087 equivalente existe em `tests/components/pricing/QuantityPriceCalculator.test.tsx` |
| `fix-denocheck-webpush-261130-2135` | **reversão** — não volta | tira `Uint8Array<ArrayBuffer>`; a `main` tem a versão correta mais nova |
| `fix-audit-minimatch-ws-261201-2044` | **downgrade** — não volta | rebaixa 12 dependências e remove 6 scripts (`test:edge`, `check:edge-publicado`, …) |

## Observação sobre `vercel.json`

A branch `chore-sem-previa-branches-agentes-261205-1415` já foi apagada do remoto, mas seu commit
está preservado no worktree local. O `vercel.json` dela é **idêntico** ao da `main` — a mudança
entrou pela #685 (`deploymentEnabled` desligando prévias para branches de agente). Nada pendente.

## Regra aplicada antes de excluir

1. Conferir que a branch não tem PR aberta.
2. Provar que o conteúdo está na `main` (arquivo a arquivo e linha a linha) ou que é obsoleto.
3. Criar tag `arquivo/<data>/<nome>` e **enviá-la ao remoto**.
4. Só então apagar a branch remota.

As branches restantes (`claude/*`, 15) **todas têm PR aberta** e seguem o fluxo normal de merge.
