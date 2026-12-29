# DOC-25 — Inteligência de mercado: limpeza diária do cache e validação Zod

- Origem: Tema B — docs/FUNCIONALIDADES_E_FERRAMENTAS.md (inventário) (Documentação funcional)
- Status auditoria: PARCIAL | Prioridade: P3 | Esforco: P
- Impacto no negocio: o texto que a IA recebe nao pode mais ser manipulado por um corpo de requisicao fora de forma.

## Estado real conferido (22/12/2026)

IMPLEMENTADO (2026-12-22).

- Limpeza diaria do cache: ja feita em `DB-37` (`20261209260000_expurgo_cache_insights_ia.sql`).
- Validacao Zod da entrada: `supabase/functions/market-intelligence-insights/index.ts` passou a declarar `RequestBodySchema` (zod) e a ler o corpo com `parseBodyWithSchema(req, RequestBodySchema, corsHeaders)` — o helper devolve 400 com `details` por campo. Saíram o `await req.json().catch(() => ({}))` e o cast `as RequestBody`.
- Campos: `days` inteiro 1..3650 (limitacao tambem aplicada em `aggregateData`), ids e nomes como string ate 200 caracteres (`MAX_FILTER_NAME_CHARS`), `forceRefresh` booleano. Tudo opcional: um corpo ausente (`{}`) continua gerando o insight de 30 dias, como antes.

## O que faltava (auditoria)

schema Zod da entrada de `market-intelligence-insights/index.ts`.

## Camadas afetadas

- `supabase/functions/market-intelligence-insights/index.ts`
- `tests/edge-functions/market-intelligence-insights-zod.test.ts`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Criterio de aceite

- o corpo da requisicao e validado antes de virar cache key e prompt.
- corpo vazio continua valido (30 dias por padrao); corpo invalido retorna 400 com detalhe por campo.
- coberto por teste em `tests/edge-functions/market-intelligence-insights-zod.test.ts`.

## Estado final

IMPLEMENTADO e testado (3 casos; `injecao-prompt-cerca-e-template.test.ts` continua verde).
