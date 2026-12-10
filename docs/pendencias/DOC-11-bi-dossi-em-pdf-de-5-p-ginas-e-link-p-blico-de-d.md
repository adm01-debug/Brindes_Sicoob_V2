# DOC-11 — BI: dossiê em PDF de 5 páginas e link público de dossiê sem acesso

- Origem: Tema A — README.md (raiz) e visão geral (Documentação funcional)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: o vendedor não leva o dossiê do cliente para a reunião nem envia o link.

## Estado real conferido

ExportDossierButton e ShareDossierButton estão montados no cabeçalho de BusinessIntelligencePage.tsx (linhas 129-130). O compartilhamento chama a edge bi-share-dossier, que gera o link público assinado; testes de contrato e de componente cobrem o fluxo (tests/components/bi/ShareDossierButton.test.tsx, tests/pages/BusinessIntelligencePage.share-dossier-unico.test.ts).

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/pages/BusinessIntelligencePage.tsx:45-46,129-130 importa e renderiza <ExportDossierButton clientId={clientId} /> e <ShareDossierButton .../>. src/components/bi/ShareDossierButton.tsx faz POST para a edge bi-share-dossier (supabase/functions/bi-share-dossier/index.ts), com testes em tests/components/bi/ShareDossierButton.test.tsx, tests/pages/BusinessIntelligencePage.share-dossier-unico.test.ts e tests/edge-functions/public-health-and-bi-share.test.ts. O segredo é referenciado em docs/secrets.md.
