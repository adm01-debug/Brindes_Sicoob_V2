# EDG-06 — Seis funções leem o catálogo só por variável de ambiente

- Origem: Catálogo / bridge (Edge Functions e integrações)
- Status auditoria: RESOLVIDO — premissa caducou e a falha e explicita | Prioridade: P2 | Esforco: P
- Impacto no negocio: credencial salva em `/admin/conexoes` não vale para filtros de material, categorias e datas; a vitrine pode aparecer vazia sem alarme.

## Estado real conferido

**RESOLVIDO — a premissa caducou.** Nenhuma edge function le mais o prefixo `EXTERNAL_*` direto do
ambiente: `grep -rn "Deno.env.get(\"EXTERNAL_" supabase/functions/` nao devolve nada. Todo acesso ao
catalogo passa por `external-db-bridge`, que resolve pela DB primeiro e so cai no ambiente como alias
legado (`index.ts:1694-1699`, `resolveCredential` em `_shared/credentials.ts:403`).

## O que falta (auditoria)

**Nada.** A segunda metade tambem esta cumprida: sem credencial, o bridge responde `503` com
`error: 'CATALOG_NOT_CONFIGURED'` e a lista de onde olhar (`index.ts:1701-1711`) — nao devolve lista vazia.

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

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `RESOLVIDO`, veredito `RESOLVIDO`.
