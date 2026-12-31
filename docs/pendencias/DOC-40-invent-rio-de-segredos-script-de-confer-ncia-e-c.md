# DOC-40 — Inventário de segredos: script de conferência e coluna "Configurado em"

- Origem: Tema F — Segurança e governança (SECURITY*, secrets, branch protection, runbooks, ADRs, docs/security) (Documentação funcional)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: integrações quebram em silêncio quando falta um segredo.

## Estado real conferido

IMPLEMENTADO. As duas metades do plano já estavam no repo desde **EDG-54**; a reauditoria
fechou a terceira, que faltava: a coluna "Configurado em" dizia `**preencher**` em 18 linhas
sem dizer **por quê** nem **o que se espera**.

| Metade do plano | Onde | Estado |
| --- | --- | --- |
| Script de conferência | `scripts/check-secrets-inventory.mjs` | JÁ EXISTIA (EDG-54) |
| Ligado no CI | `.github/workflows/ci.yml:235` | JÁ EXISTIA |
| Teste do script | `tests/scripts/secrets-inventory.test.ts` (3 casos) | JÁ EXISTIA |
| Coluna "Configurado em" com evidência | `docs/secrets.md` | **fechado agora** |

O gate compara **as duas direções**: segredo lido por `Deno.env.get` sem linha na tabela
falha, e linha na tabela sem leitor (fora da lista de leitura dinâmica) também. É a única
forma de descobrir integração sem credencial antes da produção.

## O que falta (auditoria)

Dos 18 `**preencher**`:

- **3 foram resolvidos pelo próprio código**, com o valor/expectativa escrito na linha:
  - `GITHUB_FIX_REPO` — tem padrão em `supabase/functions/github-fix-config/index.ts:13`
    (`REPO_PADRAO = 'adm01-debug/Brindes_Sicoob_V2'`). Deixou de ser dúvida: é variável
    opcional que casa com o padrão.
  - `PUBLIC_APP_URL` — **não tem fallback**: `_shared/approval-delivery.ts` faz
    `new URL(path, Deno.env.get('PUBLIC_APP_URL') ?? '')` e, sem valor, lança e a entrega sai
    `retry` com `app_url_not_configured`. Documentado o efeito real.
  - `VITE_CRM_BRIDGE_URL` / `VITE_EXTERNAL_DB_URL` — são de **build**, não de Edge Function.
- **15 viraram `⚠️ NÃO VERIFICADO`** com o motivo explícito. Elas exigem leitura no dashboard
  do Supabase ou nas integrações, e **nesta máquina não existe credencial de Supabase**
  (`~/.claude.json` guarda só nomes de MCP remoto). Marcar como "preencher" não distinguia
  "ninguém olhou" de "olhamos e falta" — agora a diferença está escrita.
- `BI_SHARE_SECRET` **mantém** o `⛔ preencher ANTES do deploy`: ali o veredito é conhecido
  (sem o secret a função responde 503), não é dúvida.

## Camadas afetadas

- `docs/secrets.md` — coluna "Configurado em" da tabela de 53 linhas + a instrução de como usar
- `scripts/check-secrets-inventory.mjs` — validado, sem alteração
- `.github/workflows/ci.yml:235` — validado, sem alteração

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Toda PR: o gate roda no job de qualidade contínua. Segredo novo sem documentação quebra o build.
- Nenhum valor de segredo foi lido, escrito ou versionado nesta rodada — só nomes e efeito.

## Dependencias

- Nenhuma. Script em Node puro, sem dependência nova.

## Criterio de aceite

- [x] Script compara as duas pontas e está no CI
- [x] Todas as 53 linhas da tabela têm a 3ª coluna preenchida (evidência ou motivo da ausência)
- [x] Zero `**preencher**` sem motivo; os 15 em aberto dizem por que e o que fazer
- [x] `node scripts/check-secrets-inventory.mjs` → 50 lidos, 67 na tabela, consistente
- [x] `npx vitest run tests/scripts/secrets-inventory.test.ts` → 3/3

## Estado final

- PRONTO

## O que continua fora do repositório

O gate é **documentação × código**. Ele não prova que o segredo existe no ambiente das Edge
Functions nem no Vault — isso exige Management API token, que não existe nesta máquina. A
verificação de valor segue **NÃO VERIFICADA**, e está escrito assim na tabela de propósito.

- NAO INICIADO
