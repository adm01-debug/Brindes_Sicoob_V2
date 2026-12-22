# PLA-T095 — Segurança e privacidade integradas

- Origem: Fase 10 — Experiência, segurança e lançamento (Plano de encerramento (100 etapas))
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: M
- Impacto no negocio: a página de entrada fica mais exposta a injeção de script e clickjacking; funções públicas ficam sujeitas a abuso e custo.

## Estado real conferido (18/12/2026)

A ficha dizia `NAO IMPLEMENTADO`; medido, a maior parte dos headers já existe.

| Item | Estado | Evidência |
| --- | --- | --- |
| Headers de segurança cobrindo `/` | **feito** | `vercel.json:52` e `public/_headers:11` (as duas cópias, como manda o `AGENTS.md`) |
| `frame-ancestors 'self'` + `X-Frame-Options` | **feito** | `vercel.json:52`, `public/_headers:3` |
| `object-src 'none'`, `base-uri 'self'`, `form-action 'self'` | **feito** | mesma linha da CSP |
| CSP com nonce (sem `'unsafe-inline'`) | **aberto** | `script-src` ainda traz `'unsafe-inline'` em `vercel.json:52,89` e `public/_headers:11` |
| Rate limit nas funções públicas | **fechado nesta sessão** | ver abaixo |
| Revisão integrada por persona | **aberto** | depende de homologação (PLA-T005) |

### Corrigido nesta sessão: teto de requisição nas APIs do catálogo

`prepareAuthenticatedCatalogRequest` (`supabase/functions/_shared/catalog-client.ts`) autenticava o
chamador e **não impunha teto nenhum**. As três APIs privadas do catálogo
(`commemorative-dates`, `materials-api`, `quote-price-attestation`) consultam um **banco de
terceiro** (`doufsxqlfjyuvxuezpln`) com `service_role` nosso: um único usuário autenticado podia
martelar a origem em nome do portal inteiro — custo e risco de contrato, não só de abuso.

- Teto novo `rateLimiters.catalogo` = **60 req/min por usuário autenticado**
  (`supabase/functions/_shared/rate-limiter.ts`), chave pelo `userId`, não pelo IP: o IP é
  compartilhado dentro da cooperativa e puniria o PA inteiro.
- Aplicado **no porteiro**, não em cada função, para que toda API do catálogo herde o teto —
  inclusive as futuras.
- `applyRateLimit` passou a aceitar cabeçalhos extras, para o `429` sair **com CORS**; sem isso o
  navegador recebe o 429 e não consegue ler o corpo (nem a mensagem, nem o `Retry-After`).
- Catraca: `tests/security/catalogo-edges-com-rate-limit.test.ts` (10 casos). Provada nos dois
  sentidos — removendo o bloco, 4 casos falham.

### Medido e deliberadamente mantido: as outras consumidoras do catálogo

A catraca revelou mais três funções que abrem o cliente legado do catálogo **sem** o porteiro. Todas
têm barreira própria, documentada, e por isso ficaram como estão:

- `categories-api` é **pública de propósito** e usa `runBotProtection` (60 req/60s por IP + bloqueio
  de 30 min) — `supabase/functions/categories-api/index.ts:45-51`.
- `external-db-inspect` exige papel `dev` — `index.ts:25`.
- `expert-chat` usa `applyRateLimit(req, rateLimiters.ai, ...)` — `index.ts:659`.

## O que falta

1. **CSP sem `'unsafe-inline'` em `script-src`** — exige nonce por resposta, e a Vercel só injeta
   nonce com middleware/edge; hoje a CSP é estática em `vercel.json` + `public/_headers`. É mudança
   de perímetro de publicação (**chame o dono**: `docs/agentes/servicos.md`).
2. **Revisão integrada por persona** — depende de PLA-T005 (homologação segregada com personas das
   duas cooperativas), que é trabalho de operação, não de código.

## Camadas afetadas

- Edge: `_shared/catalog-client.ts`, `_shared/rate-limiter.ts`
- Deploy: `vercel.json`, `public/_headers` (as duas cópias sempre juntas)

## Regras de negocio

- Escrita no catálogo externo é proibida por contrato; estas APIs são só leitura — ver
  `docs/agentes/regras-dominio.md`.

## Criterio de aceite

- [x] Headers de segurança cobrem `/`.
- [x] As funções do catálogo têm teto de requisição.
- [ ] CSP sem `'unsafe-inline'`.
- [ ] Revisão por persona.

## Estado final

- PARCIAL — headers e rate limit fechados; CSP com nonce e revisão por persona seguem abertos, os
  dois dependendo de decisão/operação do dono.
