# ADM-30 — Consumo e cota de IA não cobre todas as funções

- Origem: Dev tools, telemetria e IA (administração) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: o gasto de IA aparece menor do que é, e a cota por papel pode ser contornada.

## Estado real conferido

**RESOLVIDO.** Todas as 11 edges de IA **ativas** passam pelo wrapper de cota e registro; a 12ª não chama IA:

| Edge | Cota/registro |
| --- | --- |
| `ai-recommendations` | `callAiWithTracking` |
| `ai-workflow-step` | `callAiWithTracking` |
| `comparison-ai-advisor` | `callAiWithTracking` |
| `generate-ad-image` | `callAiWithTracking` |
| `generate-ad-prompt` | `callAiWithTracking` |
| `generate-mockup` | `callAiWithTracking` |
| `generate-product-seo` | `callAiWithTracking` |
| `kit-ai-builder` | `callAiWithTracking` |
| `magic-up-score` | `callAiWithTracking` |
| `market-intelligence-insights` | `callAiWithTracking` |
| `voice-agent` | `callAiWithTracking` |
| `generate-mockup-nanobanana` | **stub 410**, sem chamada de IA (consolidada em `generate-mockup`) |

O wrapper (`supabase/functions/_shared/ai-usage.ts`) reserva a cota **de forma atômica** (`acquire_ai_quota`),
fecha a porta em caso de falha da reserva e contabiliza stream interrompido — inclusive o caso em que o usuário
aborta o stream depois de o gateway já ter gerado, sinalizado em `metadata.billedOnInterrupt`. Sem isso bastava
cancelar para usar IA sem limite.

## O que falta (auditoria)

Nada. Nada pendente. Consumo e cota de IA cobrem todas as funções que geram custo.

## Camadas afetadas

- supabase/functions/_shared/ai-usage.ts, supabase/functions/*/index.ts

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- RESOLVIDO
