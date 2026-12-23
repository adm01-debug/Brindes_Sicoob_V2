# EDG-02 — Respostas determinísticas/fixas quando a IA falha

- Origem: IA (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: vendedor recebe "recomendação" que é só a ordem da lista, sem saber que a IA não rodou.

## Estado real conferido

**RESOLVIDO — o fallback é visível e não se disfarça de IA.** A resposta determinística continua existindo (melhor
que tela vazia), mas o operador sabe que não veio do modelo.

| Peça | Onde |
| --- | --- |
| Marcação na origem | `ai-recommendations/index.ts:45` — `fallback: true` na resposta |
| Tipo | `AIRecommendationsPanel.tsx:190-191` — `isFallback?: boolean`, comentado como "resposta veio do fallback determinístico, não do modelo" |
| Aviso | `:211` — `<FallbackBanner visible={Boolean(isFallback)} />` |
| Título trocado | `:220` — com `isFallback`, o card deixa de se chamar "Insights da IA" e vira "Notas da seleção" |
| Ligação | `:312` — o `isFallback` do hook chega ao `RecommendationResults` |

Antes, o texto determinístico aparecia sob o rótulo "Insights da IA". Agora nome e aviso acompanham a origem real.

## O que falta (auditoria)

Nada. Fallback existe, é sinalizado e não se apresenta como IA.

## Camadas afetadas

- supabase/functions/ai-recommendations/index.ts:45, src/components/ai/AIRecommendationsPanel.tsx:190,207,211,220,312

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
