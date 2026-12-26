# EDG-39 — Padrão de CORS não aplicado

- Origem: Segurança / auth (Edge Functions e integrações)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: P
- Atualização 22/12/2026: o `corsHeaders` local de `cleanup-notifications` foi trocado por
  `getCorsHeaders(req)` (a #1011/PLC-36 já está na `main`); `tests/edge-functions/cors.test.ts`
  ganhou catraca contra o curinga. Resta só a decisão do dono sobre desativar o host Lovable.
- Impacto no negocio: qualquer site hospedado na Lovable pode chamar as APIs pelo navegador de um usuário logado.

## Estado real conferido

PARCIAL — os curingas genéricos de Lovable foram fechados em 14/12/2026
(`supabase/functions/_shared/cors.ts:23-31`): os dois padrões `[a-z0-9-]+` viraram
`id-preview--fe8e4c8b-…lovable.app` e `fe8e4c8b-…lovableproject.com`, então um aplicativo
Lovable de terceiro já não recebe `Access-Control-Allow-Origin` refletido.
Coberto por `tests/edge-functions/cors.test.ts` (origem de terceiro negada, previews do
próprio projeto aceitos).

Continua aberto: `supabase/functions/cleanup-notifications/index.ts:5` ainda usa um
`corsHeaders` local com `'Access-Control-Allow-Origin': '*'`; o mesmo arquivo está na PR
#1011 (PLC-36, logging), por isso a troca por `getCorsHeaders(req)` fica para depois do
merge dela.

## O que falta (auditoria)

- trocar o `corsHeaders` local de `cleanup-notifications` por `getCorsHeaders(req)`
  (bloqueado pela #1011);
- decidir a desativação da Lovable: `https://vamos-build-awesome.lovable.app` responde
  HTTP 200 e três origens exatas dela seguem na allowlist, além do `fallbackOrigin`
  (`cors.ts:46`). Remover sem desativar o host quebra o portal publicado lá
  (`docs/DEPLOYMENT.md:17-23`).

## Camadas afetadas

- `supabase/functions/_shared/cors.ts` (usado por 92 funções)
- `supabase/functions/cleanup-notifications/index.ts` (pendente, PR #1011)

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 92 Edge Functions que importam `_shared/cors.ts`. A mudança só restringe origem
  desconhecida; origens do portal (Vercel, domínio definitivo, previews do próprio
  Lovable, localhost) seguem aceitas. Sem mudança de autenticação.

## Dependencias

- PR #1011 (PLC-36) para o `cleanup-notifications`.
- Decisão do dono sobre desativar o host Lovable.

## Criterio de aceite

- `OPTIONS`/resposta com `Origin` de aplicativo Lovable de terceiro não pode trazer
  `Access-Control-Allow-Origin` igual a essa origem — atendido em `cors.test.ts`.
- Nenhuma Edge Function com `Access-Control-Allow-Origin: '*'` fora das webhooks
  públicas declaradas — pendente para `cleanup-notifications`.

## Estado final

- PARCIAL — curingas de terceiro fechados e wildcard do `cleanup-notifications` removido
  (22/12/2026). Resta a desativação do host Lovable, que é decisão do dono.

## Fechamento do item 1 (2026-12-27)

**O `getCorsHeaders` compartilhado deixou de anunciar a Lovable para todo mundo.**

Estado anterior (`supabase/functions/_shared/cors.ts:51-59`): quando a `Origin` não estava na allowlist,
a resposta devolvia `Access-Control-Allow-Origin: https://vamos-build-awesome.lovable.app`. O comentário
dizia que isso "blocks browser requests from unknown origins" — mas o browser bloqueia com `null` ou com
qualquer valor estranho; devolver a origem da Lovable **anunciava o app que estamos desligando** em toda
requisição sem `Origin` reconhecida, em **96 funções** que importam `getCorsHeaders`.

Agora, origem não reconhecida (ou ausente) não recebe `Access-Control-Allow-Origin` nenhum.

**Teste endurecido** — `tests/edge-functions/cors.test.ts` antes só exigia `not.toBe(origin)`, o que o
fallback satisfazia. Agora exige `toBeUndefined()` para as cinco origens externas e para requisição sem
`Origin`. Suíte de edge functions: **508/508**. Prova negativa: restaurando o `cors.ts` anterior, **6 falhas**.

**Item 2 continua em aberto e é decisão do dono:** desativar `https://vamos-build-awesome.lovable.app`
(o `EXACT_ALLOWED_ORIGINS` ainda lista as três origens dela). Nada foi removido da allowlist.

**NÃO VERIFICADO:** as 96 funções não foram republicadas — a mudança só vale após deploy (PR #1235).
