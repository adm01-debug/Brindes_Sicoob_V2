# 02 — Matriz de cenários

Cada linha é um cenário rastreado de ponta a ponta (interface → hook → chamada → backend → banco →
resposta → interface) ou executado de verdade.

- **EXECUTADO** = comando, teste ou consulta rodado nesta sessão, com a saída registrada abaixo.
- **RASTREADO** = caminho seguido pelo código, sem execução.

Nenhum cenário envolveu escrita em banco, storage ou serviço externo de produção.

## Parte A — Verificações executadas (ambiente desta sessão)

Ambiente: container Linux, Node v22.23.5, npm 10.9.9, 4 CPUs, `node_modules` instalado por
`npm ci --no-audit --no-fund` (943 pacotes em 14 s) após liberar o host `europe-west1-npm.pkg.dev`,
que o próprio `package-lock.json` exige em 57 pacotes e o proxy de egresso recusava com 403.

| # | Verificação | Comando | Resultado | Veredito |
|---|---|---|---|---|
| A1 | Tipagem da aplicação e dos scripts | `npm run typecheck` | exit 0, sem diagnósticos | ✅ passa |
| A2 | Lint de `src` | `npx eslint src` | exit 1 — **870 problemas: 1 erro e 869 avisos**. O erro é `complexity 13` (máximo 10) em `src/components/sicoob/orders/OrderInvoicesTab.tsx:19` | ❌ **achado** |
| A3 | Gate de regressão de lint | `node scripts/check-eslint-baseline.mjs` | exit 0 — imprime "ESLint gate — 1 erro(s) globais", "Arquivos de aplicação alterados analisados: 0", "✅ Nenhuma regressão de lint nos arquivos alterados" | ⚠️ **achado**: o gate é diferencial e **não barra** o erro global |
| A4 | Baseline de lint declarado | leitura de `.eslint-baseline.json` | `{"generatedAt":"2026-11-08T05:11:06.280Z","totalErrors":0,"counts":{}}` — declara zero, mas o repositório tem 1 erro | ⚠️ **achado** |
| A5 | Gate de baseline de tipagem | `node scripts/check-typecheck-baseline.mjs` | exit 0; `.typecheck-baseline.json` com `total: 0` | ✅ confere |
| A6 | Autorização de edge functions | `node scripts/check-edge-authorization.mjs` | exit 0 | ✅ passa |
| A7 | Logging estruturado de edge | `node scripts/check-edge-structured-logging.mjs` | exit 0 | ✅ passa |
| A8 | Orçamento de skip de teste crítico | `node scripts/check-critical-test-skip-budget.mjs` | exit 0 — "✅ Nenhum skip novo adicionado aos contratos críticos" | ✅ passa |
| A9 | Escopo de vendedor | `node scripts/check-seller-scope.mjs` | exit 0 — "todas as queries para tabelas críticas aplicam seller scope" | ✅ passa |
| A10 | `errorElement` nas rotas | `node scripts/check-route-error-element.mjs` | exit 0 | ✅ passa |
| A11 | Aninhamento `asChild` | `node scripts/check-aschild-nesting.mjs` | exit 0 — 1.198 arquivos analisados | ✅ passa |
| A12 | Cores hardcoded em caminho Sicoob | `node scripts/check-sicoob-hardcoded-colors.mjs` | exit 0 | ✅ passa |
| A13 | Integridade do `AGENTS.md` | `node scripts/ci/check-agents-md-integrity.mjs` | exit 0 — 8 seções, 72.468 bytes | ✅ passa |
| A14 | Tags da suíte de smoke | `node scripts/check-smoke-tags.mjs` | exit 0 | ✅ passa |
| A15 | Doc de cobertura de smoke | `node scripts/e2e-smoke-coverage-doc.mjs --check` | exit 0 — "E2E_SMOKE_COVERAGE.md em dia" | ✅ passa |
| A16 | Inventário de rotas medido | `node scripts/inventario/gerar-rotas.mjs --check` | exit 1 — "`inventario/estado/rotas.json` desatualizado: rode `node scripts/inventario/gerar-rotas.mjs` e commite o resultado" | ❌ **achado** |
| A17 | ACL de funções `SECURITY DEFINER` | `node scripts/check-security-definer-acl.mjs` | exit 0 **sem verificar**: "VITE_SUPABASE_URL/SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórios" | ⚠️ **achado**: sem credencial o gate não verifica nada e ainda assim termina com sucesso |
| A18 | Vulnerabilidades de dependência | `npm audit --audit-level=high` | exit 0 — **"found 0 vulnerabilities"** | ⚠️ **achado**: `PENDENCIAS.md` e `RELATORIO_CI.md` afirmam que `undici` e `zod` altos bloqueiam o CI; na árvore atual não há mais nenhuma |
| A19 | Build de produção | `npm run build` | exit 0. Avisos: plugin PostCSS sem a opção `from`; "Some chunks are larger than 600 kB after minification" | ⚠️ passa com avisos |
| A20 | Suíte Vitest completa | `npx vitest run --reporter=dot --silent` | exit 0 — **597 arquivos aprovados, 4 ignorados (601); 6.882 testes aprovados, 68 ignorados (6.950)**, em 202 s | ✅ passa |
| A21 | Projeto Supabase dos MCPs disponíveis | `get_project_url` nos MCPs Supabase | `doufsxqlfjyuvxuezpln` (catálogo externo) e `pgxfvjmuubtbowutlide` (CRM); nenhum é `cfmzkthhgliqelozlmwu` | ⛔ banco oficial fora de alcance |
| A22 | Suíte Playwright | — | **não executada**: destino E2E isolado não configurado e o cleanup global grava/exclui dados | ⛔ não coberto |

### O que a Parte A já estabelece

Tipagem, build e a suíte Vitest inteira estão verdes nesta árvore, e não há vulnerabilidade alta de
dependência — ao contrário do que a documentação de CI do repositório afirma. Os problemas que
sobram nesta parte são de **gate**: três verificações passam sem garantir o que prometem (A3/A4 toleram
um erro real de lint; A17 termina com sucesso sem ter verificado nada) e um artefato medido está
desatualizado (A16).

---

## Parte A2 — Reexecução no código atual (01/12/2026, `main` em `e70fe6c`)

A varredura original rodou em 22–23/11 contra `54e7819`. Entre aquela data e esta, a `main` recebeu
**124 commits e 497 arquivos alterados**, então todas as medições foram repetidas. Ambiente: Node
v22.23.5, npm 10.9.9, 4 CPUs, `npm ci` com 943 pacotes.

| # | Verificação | Comando | Resultado em 01/12 | Mudou desde 23/11? |
|---|---|---|---|---|
| B1 | Tipagem | `npm run typecheck` | exit 0 | igual |
| B2 | Lint de `src` | `npx eslint src` | exit 0 — **0 erros**, 1 aviso corrigível | ✅ **resolvido**: o erro `complexity 13` em `OrderInvoicesTab.tsx` saiu no commit `54e7819` (PR #404), que extraiu `src/components/sicoob/orders/utils/amount.ts` |
| B3 | Gate de regressão de lint | `node scripts/check-eslint-baseline.mjs` | exit 0 — "0 erro(s) globais", 5 arquivos alterados analisados | ✅ coerente agora |
| B4 | **Vulnerabilidade de dependência** | `npm audit --audit-level=high` | exit 1 — **1 vulnerabilidade crítica**: `cross-spawn` 7.0.0–7.0.6 (GHSA-ghv9-86vm-4v8m, injeção de comando no Windows ao executar arquivos `.bat`), puxada por `eslint@9.39.4` | ❌ **novo achado**: em 23/11 eram 0 |
| B5 | Gate de segurança do repo | `node scripts/check-npm-audit.mjs` | imprime `❌ SECURITY GATE FAILED: 1 critical/high vulnerabilities: cross-spawn (critical)` | ❌ **novo**: esse é check obrigatório; o próximo run do CI reprova |
| B6 | `npm audit fix --dry-run` | — | não propõe nenhuma troca de pacote: não há versão corrigida alcançável pelo range atual | — |
| B7 | Orçamento de skip de teste crítico | `node scripts/check-critical-test-skip-budget.mjs` | exit 0 | igual |
| B8 | Escopo de vendedor | `node scripts/check-seller-scope.mjs` | exit 0 | igual |
| B9 | `errorElement` nas rotas | `node scripts/check-route-error-element.mjs` | exit 0 | igual |
| B10 | Autorização de edge functions | `node scripts/check-edge-authorization.mjs` | exit 0 | igual |
| B11 | Logging estruturado de edge | `node scripts/check-edge-structured-logging.mjs` | exit 0 | igual |
| B12 | Cores hardcoded Sicoob | `node scripts/check-sicoob-hardcoded-colors.mjs` | exit 0 | igual |
| B13 | ACL de `SECURITY DEFINER` | `node scripts/check-security-definer-acl.mjs` | exit 0 **sem verificar**: "VITE_SUPABASE_URL/SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórios. Execução local ignorada." | ⚠️ **persiste**: gate termina com sucesso sem ter auditado nada |
| B14 | Inventário de rotas medido | `node scripts/inventario/gerar-rotas.mjs --check` | exit 1 — "`inventario/estado/rotas.json` desatualizado" | ⚠️ **persiste** 8 dias depois |
| B15 | Build de produção | `npm run build` | exit 0, com "Some chunks are larger than 600 kB after minification" | igual |
| B16 | Suíte Vitest completa | `npx vitest run --reporter=dot --silent` | exit 0 — **688 arquivos aprovados, 4 ignorados (692); 7.424 testes aprovados, 68 ignorados (7.492)**, em 284 s | ✅ cresceu de 6.882 para 7.424 testes |
| B17 | Estado dos checks na `main` | `gh api repos/.../commits/<sha>/check-runs` | 2 em **failure**: `drift-check` e `performance-audit` | ❌ **achado atual** |
| B18 | Causa do `drift-check` vermelho | log do job 142444805300 | `::error::Secret SUPABASE_ACCESS_TOKEN não configurado` e depois `exit code 1` em `check-migration-ledger-drift.mjs` | ❌ o gate que detecta DDL fora do fluxo está **cego** |
| B19 | Causa do `performance-audit` vermelho | log do job 142281734112 | `::error::Secrets ausentes:$MISSING. Configure em Settings > Secrets and variables > Actions` | ❌ auditoria de performance do banco não roda |
| B20 | Projeto Supabase alcançável | `get_project_url` nos MCPs | segue `doufsxqlfjyuvxuezpln` (catálogo) e `pgxfvjmuubtbowutlide` (CRM); o oficial `cfmzkthhgliqelozlmwu` continua fora | ⛔ igual |
| B21 | `npm ci` em ambiente sem o registry privado | `npm ci` | falhou até liberar `europe-west1-npm.pkg.dev` no proxy: o `package-lock.json` resolve **57 pacotes** nesse host (`npm error 404 ... /lovable-core-prod/sandbox-npm-cache/...`) | ❌ **achado com evidência de execução** — a auditoria de 28/11 classificou isso como refutado ("o CI instala normalmente"); no CI instala, mas em qualquer ambiente sem acesso àquele host a instalação não completa |
| B22 | Suíte Playwright | — | **não executada**: destino E2E isolado ainda sem segredos | ⛔ igual |

### O que a Parte A2 estabelece

O núcleo de qualidade melhorou: lint zerou, a suíte cresceu 8% e segue verde, tipagem e build passam.
Os problemas que sobram nesta parte são de **vigilância**: uma vulnerabilidade crítica entrou na árvore
e vai reprovar o próximo CI (B4/B5); dois checks obrigatórios estão vermelhos na `main` por falta de
segredo, um deles justamente o que detectaria DDL aplicado fora do fluxo (B17–B19); e dois gates
continuam dando "sucesso" sem verificar o que prometem (B13/B14).

<!-- CENARIOS:PARTE-B -->
