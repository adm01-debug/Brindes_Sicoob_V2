# EDG-02 — Respostas determinísticas/fixas quando a IA falha

- Origem: IA (Edge Functions e integrações)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: vendedor recebe "recomendação" que é só a ordem da lista, sem saber que a IA não rodou.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

sinalizar `fallback:true` na UI de forma visível e registrar métrica; ou remover o fallback e exibir indisponibilidade.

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

- **Conferido em codigo (esta sessao).** Metade do criterio de aceite ja existia e a outra metade foi
  implementada agora.
- **Sinalizacao visivel (ja existia):** a edge devolve `fallback: true` (`ai-recommendations/index.ts:45`), o
  hook expoe `isFallback` (`useAIRecommendations.ts:220`) e o painel troca o titulo de "Insights da IA" para
  **"Notas da selecao"** e mostra `FallbackBanner` (`AIRecommendationsPanel.tsx:211,220`). Consumido por
  `SmartRecommendations.tsx`, `ProductDetail.tsx` e `QuoteAIRecommendationsDialog.tsx`.
- **Metrica (implementada agora):** o front nao registrava nada — so a edge logava. Agora
  `logFallback()` em `useAIRecommendations.ts` emite `logger.warn("[useAIRecommendations] resposta em
  fallback determinístico (IA não rodou)", { products, client, recommendations })` a cada resposta em
  fallback, e `logger.debug` quando quem serviu foi o cache. Assim da para contar quantas recomendacoes
  foram entregues pela ordem da lista.
- `tsc` limpo; `eslint` 0 erros (1 warning `max-lines-per-function` pre-existente no hook).
- **NAO VERIFICADO em runtime:** nao foi provocado um fallback real (chave de IA ausente) para ver a linha
  de log sair em producao.

