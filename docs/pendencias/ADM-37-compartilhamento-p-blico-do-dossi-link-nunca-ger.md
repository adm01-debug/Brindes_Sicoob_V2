# ADM-37 — Compartilhamento público do dossiê: link nunca é gerado

- Origem: BI (`/ferramentas/bi`) — origem dos números (tarefa 4) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: a página pública de dossiê existe, mas ninguém consegue criar o link.

## Estado real conferido

RESOLVIDO: botão 'Compartilhar dossiê' (`ShareDossierButton.tsx`) no BI chama `bi-share-dossier` (na allowlist de publicação) e gera o link público `/dossie/<token>`, commit 29b1418ff (#514).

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/components/bi/ShareDossierButton.tsx ('Compartilhar dossiê') está montado em src/pages/BusinessIntelligencePage.tsx:130, chama POST em supabase/functions/bi-share-dossier (confirmado na allowlist de publicação, .github/workflows/deploy-sicoob-functions.yml:102) e gera o link público /dossie/<token> com validade de 7 dias. Commit 29b1418ff (#514, mesmo PR do ADM-36).
