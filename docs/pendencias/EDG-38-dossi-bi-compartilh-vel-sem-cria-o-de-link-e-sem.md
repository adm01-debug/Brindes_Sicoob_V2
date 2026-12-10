# EDG-38 — Dossiê BI compartilhável sem criação de link e sem conteúdo

- Origem: Segurança / auth (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: vendedor não consegue enviar o dossiê do cliente por link.

## Estado real conferido

Botão 'Compartilhar dossiê' gera link assinado via bi-share-dossier; página pública /dossie/:token mostra o conteúdo real do dossiê; segredo dedicado BI_SHARE_SECRET com falha fechada.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): ShareDossierButton.tsx (PR #727, 'dossie em PDF e link publico do dossie voltam a ter botao na tela') faz POST em bi-share-dossier para gerar o token/link (linhas 38-49) e está acoplado em BusinessIntelligencePage.tsx. PublicDossierPage.tsx é servida nas rotas /dossie/:token e /public/dossie/:token (src/routes/config/public.ts:61-62,89-90) e renderiza conteúdo real (ClientHealthHero, ClientOverview360, ClientCategoryRadar, ClientSeasonalityHeatmap, ClientVsIndustryComparison), não uma página vazia. A edge usa segredo dedicado BI_SHARE_SECRET com falha fechada quando ausente (contract.ts: resolveBiShareSecret/createBiShareUnavailableResponse, index.ts:15,97-99) e está na allowlist de deploy (linha 102). Fix de segurança adicional (#796, comparação de assinatura sem curto-circuito) também já mesclado.
