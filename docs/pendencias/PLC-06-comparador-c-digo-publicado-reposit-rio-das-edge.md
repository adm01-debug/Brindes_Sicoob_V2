# PLC-06 — Comparador "código publicado × repositório" das Edge Functions não está ligado

- Origem: A. CI/CD, GitHub e governança de entrega (Planos de melhorias e correções)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: uma função alterada direto no Supabase passa despercebida.

## Estado real conferido

O workflow .github/workflows/edge-published-drift.yml (criado na PR #771, mesclado 07/12/2026) roda diariamente às 05:00 UTC, baixa o fonte publicado de cada Edge Function com scripts/check-edge-published-source.mjs e aplica scripts/ci/edge-published-drift-gate.mjs, que falha o job quando encontra função alterada só em produção (estado 'simbolo-so-em-producao') ou ausente do repositório. É exatamente o job agendado com SUPABASE_ACCESS_TOKEN que o item pedia.

## O que falta (auditoria)

nada.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): Resolvido por commit d5c5e9b5e (07/12/2026, PR #771), posterior à auditoria de 05/12 que via o script scripts/compare-edge-functions.mjs como órfão (nenhum workflow o chamava). O commit criou .github/workflows/edge-published-drift.yml, que roda em schedule diário (cron '0 5 * * *') + workflow_dispatch, baixa o fonte publicado com scripts/check-edge-published-source.mjs e aplica a catraca scripts/ci/edge-published-drift-gate.mjs — confirmado por leitura direta: a função classificar() marca como 'bloqueio' os estados ausente-no-repo/nao-colhida e como 'alerta' o estado simbolo-so-em-producao (função editada só no painel do Supabase), e falha = bloqueios.length > 0 || alertas.length > 0; o step 'Aplicar a catraca' do workflow roda esse gate e o job falha quando há divergência real.
