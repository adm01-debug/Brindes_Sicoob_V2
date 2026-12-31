# SIC-012 — Seed e login de teste com papéis inexistentes

- Origem: 2. Usuários e papéis (Fluxos Sicoob)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: P
- Impacto no negocio: não há massa de teste confiável para homologar com a cooperativa.

## Estado real conferido

A ficha pedia três coisas: seed com papéis reais, duas cooperativas e personas PA/Singular, e a remoção do
seed e do `QuickTestLogin` legados.

- **Seed com papéis reais** — existe: `supabase/functions/sicoob-seed-qa/index.ts:18-23` declara
  `QA_USERS` com `gerente_pa`, `gestor_compras`, `vendedor` e `admin`; `ensureUser` (`:28-65`) cria/atualiza
  o usuário no Auth, grava `profiles` com `pa_id`/`cooperativa_id` e a linha em `user_roles`. Os papéis batem
  com o vocabulário do serviço (`src/services/sicoob/userService.ts:21,24`).
- **Senha nunca previsível** — `:73-80`: sem `SICOOB_QA_USER_PASSWORD` a edge responde `503
  qa_password_not_configured`; não há fallback fixo no código (coberto por
  `tests/security/sicoob-seed-authz.test.ts`, que proíbe `|| "senha"`).
- **Duas cooperativas** — `:96-100` cria `SING-QA-001` + `PA-QA-001`, e o cenário `consolidacao` (`:110-116`)
  cria mais um PA; o cenário `rls-cross` (`:135-140`) cria `SING-QA-OUTRA` com `PA-LONGE`, exatamente para o
  teste cruzado.
- **Personas PA/Singular** — quatro cenários nomeados no mesmo handler: `consolidacao`, `alcada-gestor`,
  `rls-cross` e `piloto`, cada um semeando o estado que a jornada precisa.
- **Registro da execução** — a edge grava `qa_runs` + `qa_run_steps` (`:86-95`, `:150-156`) e marca `failed`
  com a mensagem real quando algo quebra (`:162-176`); não há "sucesso" falso.
- **`QuickTestLogin`** — **removido**. `grep -rn QuickTestLogin src/ supabase/ scripts/` não devolve nada além
  de documentação histórica em `docs/execucao/`. O caminho de uso hoje é `src/lib/qa-seed.ts:57`
  (`supabase.functions.invoke("sicoob-seed-qa")`) chamado pela tela de Pré-flight e por `scripts/seed-qa.mjs`.
- **Autorização** — `authorize(req, { requireRole: "dev", enforceServerSide: true })` (`:71`); a edge está na
  allowlist de publicação (`scripts/ci/verify-supabase-functions-published.mjs:152`).

## O que falta (auditoria)

Nada.

## Camadas afetadas

- Edge `sicoob-seed-qa` (publicada), `src/lib/qa-seed.ts`, `scripts/seed-qa.mjs`, tela de Pré-flight.

## Regras de negocio

- Só papel `dev` dispara seed; a autorização é sempre do servidor.
- Senha de QA vive em secret (`SICOOB_QA_USER_PASSWORD`), nunca no repositório.
- Ids fixos (`00000000-...`) tornam o seed idempotente: rodar duas vezes não duplica dado.
- Seed de QA **nunca** aponta para o projeto oficial nem para o catálogo — guarda em
  `scripts/e2e-target.mjs` (`FORBIDDEN_PROJECT_IDS`).
- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Ambiente de homologação/QA. Em produção, só o papel `dev` alcança.

## Dependencias

- Secret `SICOOB_QA_USER_PASSWORD` configurada no projeto de destino.
- Tabelas `cooperativas`, `postos_atendimento`, `pa_budgets`, `sicoob_orders`, `sicoob_approval_requests`,
  `qa_runs`, `qa_run_steps` (todas em `main`).

## Criterio de aceite

- [x] Seed grava papéis reais (`gerente_pa`, `gestor_compras`, `vendedor`, `admin`).
- [x] Duas cooperativas disponíveis, com PA em cada uma.
- [x] Personas PA/Singular por cenário nomeado.
- [x] `QuickTestLogin` e seed legado fora do código ativo.
- [x] Documentação do caminho de uso atualizada.

## Estado final

- **Código**: PRONTO, verificado por leitura de `sicoob-seed-qa/index.ts:18-176` e `src/lib/qa-seed.ts:1-60`.
- **Testes**: `npx vitest run tests/scripts/seed-qa-real-db33.test.ts tests/lib/qa-seed.test.ts
  tests/security/sicoob-seed-authz.test.ts` → **17 passaram / 0 falharam**.
- **Runtime**: NÃO VERIFICADO — exige projeto de QA com `SICOOB_QA_USER_PASSWORD`; não há credencial de QA
  nesta sessão. O seed não foi executado contra banco nenhum.
