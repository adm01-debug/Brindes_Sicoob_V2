# QA-27 — Teste de carga não operacional

**Status:** PRONTO
**Prioridade:** P3
**Camada:** CI (GitHub Actions) + `scripts/load-test.mjs`

## Auditoria original

"executar periodicamente em homologação, com limites que reprovem."

## O que já existia

`scripts/load-test.mjs`, exposto como `npm run test:load` (`package.json:110`).
Já tinha os limites que reprovam — que era metade do critério:

- p95 acima de `LOAD_TEST_P95_MS` (padrão 1000 ms) entra em `violacoes`
  (`scripts/load-test.mjs:77`) e o script sai com `process.exitCode = 1` (`:105`).
- taxa de erro acima de `LOAD_TEST_MAX_ERROR_RATE` idem (`:78`).
- Sem `VITE_SUPABASE_URL`/`SUPABASE_ANON_KEY` sai com código 2 em vez de passar
  silenciosamente (`:8-12`).

## O que faltava

Nada executava o script. Nenhum dos 13 workflows agendados do repositório o
chamava, então a capacidade para picos de campanha continuava desconhecida.

## Implementação

`.github/workflows/carga-semanal.yml`:

- `schedule: cron '0 5 * * 0'` — domingo 05:00 UTC, 02:00 BRT, janela de baixo
  tráfego contra produção.
- `workflow_dispatch` com `concorrencia` e `requisicoes` ajustáveis para ensaio
  de pico planejado.
- `if: github.ref == 'refs/heads/main'` e `environment: construction`, igual aos
  demais workflows deste repositório.
- `concurrency` sem `cancel-in-progress`: dos dois testes de carga, um não deve
  derrubar o outro no meio e esconder uma regressão.
- Alvo fixo: `scripts/load-test.mjs` bate em `/functions/v1/health-check`, que
  não escreve nada — o teste mede latência e estabilidade sem criar pedidos
  falsos em produção.
- `timeout-minutes: 20`.

## Verificação

- `actionlint .github/workflows/carga-semanal.yml` → exit 0
- `act -j carga -n -W .github/workflows/carga-semanal.yml` → plano resolve os 3
  passos (checkout, Node, carga) sem erro de schema
- NÃO VERIFICADO: execução real contra produção. Só roda na `main` daqui, ou por
  `workflow_dispatch` depois do merge.
