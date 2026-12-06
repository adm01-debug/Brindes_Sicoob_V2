# ADR 0003 — Validação Zod Obrigatória em Edge Functions

**Status:** Accepted · **Date:** 2025-Q4


## Estado de aplica??o (2026-12-06)

Medido no repo, n?o estimado:

- **62** edge functions leem corpo (`req.json()`) e **18** importam `npm:zod` ? a meta de
  "100% das edge functions com Zod" desta ADR **n?o est? cumprida** (restam 44).
- **N?o existe gate de CI** que exija valida??o: `.github/workflows/automation-local.yml` roda
  `automation.mjs doctor` e `automation.mjs test`, que n?o varrem `supabase/functions`.

Consequ?ncia pr?tica: o padr?o abaixo continua valendo para quem cria fun??o nova, mas a promessa de
100% ? aspiracional. Fechar a lacuna exige um script de auditoria (por arquivo: l? corpo ? tem Zod)
rodando no CI, e a migra??o das 44 fun??es restantes em lotes.

## Contexto
50+ edge functions expostas publicamente. Validação manual produzia bugs sutis (campos opcionais, tipos coerced).

## Decisão
**Toda** edge function com body de cliente valida via Zod com `safeParse` e retorna 400 com `error.flatten().fieldErrors` em caso de falha. CORS inline (`_shared/cors.ts`).

## Consequências
- ✅ 100% de cobertura de validação (ver `docs/EDGE_FUNCTIONS.md`)
- ✅ Mensagens de erro padronizadas para o front
- ⚠️ Bundle Deno ~30KB maior por função (aceitável)

## Padrão
```ts
const Schema = z.object({ /* ... */ });
const parsed = Schema.safeParse(await req.json());
if (!parsed.success) return new Response(
  JSON.stringify({ error: parsed.error.flatten().fieldErrors }),
  { status: 400, headers: corsHeaders }
);
```
