# P0 E2E Flows

Cenários **P0** do `docs/RUNBOOK.md` em formato Playwright. Os cenários com
infraestrutura e contrato implementados executam normalmente. Os que ainda estão
com `test.skip` são contabilizados por arquivo em `BASELINE_BY_FILE`, dentro de
`scripts/check-critical-test-skip-budget.mjs`: acrescentar um skip aqui quebra o
CI. Destrave cada cenário junto com sua UX de degradação e **baixe o número no
orçamento no mesmo PR** — a catraca só aperta.

`test.fixme` é usado quando o corpo nunca foi escrito: aparece como dívida
declarada na listagem e não entra no orçamento de skip. Nunca use `expect(true)`
para "fechar" um cenário — verde falso não é cobertura.

As specs **sem sessão** (01, 02 e 08) rodam no project `chromium-p0`, que o job
`e2e` do `e2e.yml` executa em todo PR sem backend remoto. As specs que exigem
sessão só rodam em `chromium-authed`, que **requer `E2E_USER_EMAIL` e
`E2E_USER_PASSWORD`**. As rotas usadas aqui saíram do RUNBOOK e precisam existir
em `src/routes` (`/produtos`, `/reset-password`, `/favoritos`).

## Mapeamento

| Spec                           | Cenário                                         | Skips no orçamento |
| ------------------------------ | ----------------------------------------------- | ------------------ |
| `01-auth-recovery.spec.ts`     | Auth fora do ar / sessão expirada               | 0 |
| `02-catalog-degraded.spec.ts`  | DB externo offline → tela de erro, sem branco   | 3 |
<<<<<<< HEAD
| `03-quote-blocked.spec.ts`     | CRM nativo/catálogo offline durante criação de orçamento | 1 |
| `04-checkout-blocked.spec.ts`  | Edge functions de pagamento/order com 5xx       | 1 |
=======
| `03-quote-blocked.spec.ts`     | Edge `sync-quote-bitrix` offline durante o envio | 1 |
| `04-checkout-blocked.spec.ts`  | RPC `convert_quote_to_sicoob_order` com 5xx      | 1 |
>>>>>>> 3747e1fb6 (docs(var-175,var-160): corrigir casos E2E por papel e descricao dos specs P0)
| `05-admin-down.spec.ts`        | full-op-diagnostics ou MCP fora do ar           | 3 |
| `06-auth-lifecycle.spec.ts`    | Login, refresh e logout (requer conta E2E)      | 4 |
| `07-rls-enforcement.spec.ts`   | Isolamento remoto entre personas                | 2 |
| `08-password-recovery.spec.ts` | Recuperação, validações e anti-enumeração       | 0 |

Mocks compartilhados em `_mocks.ts` (interceptam via `page.route()`).
