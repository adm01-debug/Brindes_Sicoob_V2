# FE-043 — Componentes de busca com resultados mock (órfãos)

- Origem: 4. Busca (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: risco de exibir resultados inventados.

## Estado real conferido

A recomendacao original era remover os componentes (AdvancedSearch, VisualSearchButton, VoiceSearchOverlay, VisualSearchResultsDialog) por serem orfaos com risco de mock. Em vez disso, src/pages/AdvancedSearchPage.tsx (comentario de abertura cita FE-043) passou a monta-los com rota propria (/busca-avancada, src/routes/config/tools.ts:53-54), ligados a dados reais (edge functions visual-search, busca por texto/voz real). Deixaram de ser orfaos e deixaram de ser mock.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): Os componentes citados como orfaos (AdvancedSearch, VisualSearchButton, VoiceSearchOverlay, VisualSearchResultsDialog) agora sao importados e usados em src/pages/AdvancedSearchPage.tsx (comentario no topo do arquivo cita explicitamente FE-043). Em vez de remover, outro agente deu porta de entrada real (/busca-avancada) a eles, conectados a dados reais (edge functions), nao mock.
