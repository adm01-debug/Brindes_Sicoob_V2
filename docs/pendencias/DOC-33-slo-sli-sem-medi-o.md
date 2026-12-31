# DOC-33 — SLO/SLI sem medição

- Origem: Tema E — Observabilidade, SLO, SLA, DR, Go-Live, flags (Documentação funcional)
- Status auditoria: PRONTO (24/12/2026) | Prioridade: P2 | Esforco: M
- Impacto no negocio: as metas de serviço não são medidas, então não podem ser cobradas nem cumpridas.

## Estado real conferido

**Já estava implementado** — a auditoria leu só `docs/SLO.md` e concluiu "não medido", sem procurar código:

| Item da lacuna | Onde está, de fato |
| --- | --- |
| Coleta de SLI de performance (LCP/INP/CLS/TTFB, p75/p95) | `useWebVitals` → `telemetry_events` (`event_type='web_vitals'`); painel `ServiceLevelsCard` ↔ `useServiceLevels` (`src/hooks/infrastructure/useServiceLevels.ts:129`), ligado em `AdminTelemetriaPage.tsx:104` |
| Painel classificado contra a meta | `evaluateMetric` compara com `SLO_LIMITS` e diz "sem amostra suficiente" abaixo de 10 amostras em vez de "bom" |
| Cobertura de resposta a incidente (SLO 4) | `SecurityLevelsCard` ↔ `useSecurityLevels`, lê `bot_detection_log` + `login_attempts` |

O que **não** existe e é honesto dizer: **uptime** (nenhuma fonte mede disponibilidade do próprio app) e
**error budget** (derivaria do uptime). Ambas seguem em `docs/SLO.md` §1 como não medidas.

**Corrigido nesta passagem — erro de cálculo, não de documentação:**

`useSecurityLevels` fazia `unmitigated = total de linhas − bloqueadas`. Mas o mesmo log guarda as
requisições **legítimas** (`blocked: false`, `detection_reason: 'ok'`), gravadas para o rate-limit
contar (`collections-public-react/index.ts:68` e irmãs). Resultado: 100 reações normais + 1 bloqueio
davam `unmitigated = 100` e o painel classificava `atencao` — **tráfego bom aparecia como incidente
aberto**. Agora `ehDeteccao()` exclui `'ok'` e `detections` conta só detecção de verdade.

Prova de regressão: reintroduzindo o cálculo antigo, o teste novo falha com `expected 101 to be 1`;
com a correção, 8/8.

## O que falta (auditoria)

coleta dos SLIs (uptime das funções, latência p95), painel de error budget e job de integridade de preço na conversão.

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

## Criterio de aceite

- [x] SLI de performance coletado e classificado contra a meta (`ServiceLevelsCard`)
- [x] Cobertura de resposta a incidente medida (`SecurityLevelsCard`)
- [x] Contagem de detecção separa requisição legítima de detecção (`ehDeteccao`)
- [ ] Uptime medido — sem fonte; fora do escopo desta ficha, registrado em `docs/SLO.md` §1
- [ ] Error budget — depende do uptime

## Estado final

- PRONTO (24/12/2026). Implementação e correção com evidência acima.
- Verificado: `npx vitest run tests/hooks/infrastructure/useSecurityLevels.test.ts` → **8/8**;
  `docs/SLO.md` §0 e §4 atualizados para dizer o que é medido e por quê.
