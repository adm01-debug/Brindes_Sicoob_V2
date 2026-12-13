# EDG-11 — `quote-sync` legado: sem uso, sem autenticação e lendo a base errada

- Origem: CRM / Bitrix (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: endpoint exposto que pode disparar envios ao n8n/SalesPro sem controle; nenhum ganho atual.

## Estado real conferido

O risco de segurança citado (endpoint sem auth que podia disparar envios ao n8n/SalesPro) foi neutralizado: `QUOTE_SYNC_DISABLED = true` (`quote-sync/index.ts:17`) faz todo request não-OPTIONS retornar 410 antes de tocar em qualquer CRM/webhook (linhas 120-126). O código antigo (sem autenticação, lendo EXTERNAL_CRM_URL) está morto mas ainda presente no arquivo, com remoção planejada apenas no desligamento formal do Bitrix (comentário linha 13-16). A função continua no allowlist de deploy (ocupa 1 das 100 vagas), não foi despublicada.

## O que falta (auditoria)

remover o código morto e despublicar a função quando o desligamento do Bitrix/SalesPro for formalizado (já referenciado em docs/audits/AUDITORIA_10_10_2026-11-28.md, seção 8, passo 5).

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
- PARCIAL em 2026-12-10 (varredura automatizada, verificado adversarialmente): supabase/functions/quote-sync/index.ts:13-17 define `QUOTE_SYNC_DISABLED = true` com comentário 'Desativada em 28/11/2026: o handler não autenticava o chamador e gravava no CRM externo... Não há chamador vivo... A remoção do código vem no desligamento do Bitrix'. Linhas 120-126: toda chamada (exceto OPTIONS) retorna HTTP 410 ANTES de qualquer acesso a CRM/n8n/SalesPro — o código antigo (sem auth, lendo base via EXTERNAL_CRM_URL) ficou inalcançável. A função ainda está no allowlist de deploy (.github/workflows/deploy-sicoob-functions.yml:67), ou seja, não foi literalmente despublicada — foi desativada em runtime.

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `RESOLVIDO`, veredito `RESOLVIDO`.
