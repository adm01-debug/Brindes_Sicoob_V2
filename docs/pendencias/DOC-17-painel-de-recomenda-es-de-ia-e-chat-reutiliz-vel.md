# DOC-17 — Painel de recomendações de IA e chat reutilizável

- Origem: Tema B — docs/FUNCIONALIDADES_E_FERRAMENTAS.md (inventário) (Documentação funcional)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: sugestões de venda cruzada por IA ficam restritas à página de produto.

## Estado real conferido

`QuoteAIRecommendationsDialog` está integrado em src/pages/QuoteBuilderPage.tsx: o vendedor abre as sugestões de cross-sell por IA direto do construtor de orçamento (botão "Sugerir", linha 138), com os produtos filtrados e nome do cliente passados como contexto.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): O painel de recomendações de IA foi montado no orçamento, como o doc sugeria: src/pages/QuoteBuilderPage.tsx:137-138 tem o botão "Sugerir" (Sparkles) que abre `QuoteAIRecommendationsDialog` (import linha 21, uso linha 206) dentro do construtor de orçamento (`/orcamentos/novo`), não mais restrito à página de produto.
