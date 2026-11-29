# ADM-37 — Compartilhamento público do dossiê: link nunca é gerado

- Origem: BI (`/ferramentas/bi`) — origem dos números (tarefa 4) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: a página pública de dossiê existe, mas ninguém consegue criar o link.

## Estado real conferido

IMPLEMENTADO em PR. A pagina `/dossie/:token` e a edge `bi-share-dossier` (POST assina, GET valida) ja existiam, mas (a) nada chamava a edge e (b) a funcao nao estava na lista de publicacao. Criado `ShareDossierButton` na barra do BI (link de 7 dias, copia para a area de transferencia) e `bi-share-dossier` incluido em `deploy-sicoob-functions.yml` e `requiredFunctions`. Falta apenas configurar o segredo `BI_SHARE_SECRET` no Supabase (a edge responde 503 sem ele).

## O que falta (auditoria)

botão "Compartilhar dossiê" no BI e o segredo configurado.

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
