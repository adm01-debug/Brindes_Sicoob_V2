# EDG-46 — `system-healthcheck` com resultado fixo

- Origem: Saúde / monitoramento (Edge Functions e integrações)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: painel mostra "saudável" mesmo com login ou integrações fora.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

checagem real de Auth e dos bridges (`external-db-bridge`/`crm-db-bridge` `?op=ping`).

## Camadas afetadas

- 

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- NAO INICIADO

- **DEFEITO REAL ENCONTRADO E CORRIGIDO (esta sessao).** Database e Auth ja eram checagem real, mas os
  dois bridges NUNCA foram verificados: `system-healthcheck` lia `VITE_EXTERNAL_DB_URL` e
  `VITE_CRM_BRIDGE_URL` e chamava `${url}/health`. As duas variaveis **nao existem em nenhum outro ponto do
  projeto** (`grep -rn "VITE_EXTERNAL_DB_URL\|VITE_CRM_BRIDGE_URL" src/ supabase/functions/` retorna so o
  proprio healthcheck), e o path `/health` nao e servido por bridge nenhum. Resultado: as duas checagens
  caíam sempre em `skipped`, `allHealthy` considerava `skipped` como bom, e o status geral saia **healthy**
  com o catalogo externo fora do ar.
- **Correcao:** os bridges passaram a ser chamados pelo contrato que realmente existe —
  `${SUPABASE_URL}/functions/v1/external-db-bridge?op=ping` e
  `${SUPABASE_URL}/functions/v1/crm-db-bridge?op=ping` (`crm-db-bridge/index.ts:1191` documenta
  `GET ?op=ping -> { ok, status }`). O helper `checkBridge` valida **HTTP ok E `body.ok === true`**, porque
  um gateway respondendo 200 com HTML nao pode contar como saudavel.
- `deno check supabase/functions/system-healthcheck/index.ts` -> limpo.
- `node scripts/ci/check-edge-allowlist-coverage.mjs` -> "Nenhuma divida nova de cobertura de publicacao."
- **NAO VERIFICADO em runtime:** a edge nao foi deployada nem chamada; o resultado `healthy/degraded/down`
  contra os bridges reais de producao nao foi observado.

