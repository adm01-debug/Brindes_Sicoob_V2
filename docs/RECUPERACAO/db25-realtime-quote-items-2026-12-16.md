# DB-25 — `quote_items` fora da publicação Realtime, indicador de hardening e guarda de cobertura

Data: 2026-12-16 · Item do índice: DB-25 · Origem: auditoria das lacunas de 2026-10-11.

Este documento consolida duas frentes que estavam separadas: a publicação da tabela
(PR #941, de 13/12) e a guarda de cobertura (esta entrega). O conteúdo da #941 foi
incorporado byte a byte aqui; a branch original fica preservada em tag.

## Sintoma

A consolidação de orçamentos do gestor assina dois canais:

- `src/pages/GestorOrcamentos.tsx:48` — `useRealtimeSync('quotes', ...)`
- `src/pages/GestorOrcamentos.tsx:49` — `useRealtimeSync('quote_items', ...)`

O segundo não fazia nada. `supabase_realtime` está com `puballtables = false` e a
lista publicada não incluía `quote_items`, então o `postgres_changes` ficava mudo:
alterar um item não atualizava a tela até recarregar. Sem erro no console, porque
assinar tabela não publicada é silencioso no Supabase.

## Estado antes (medido em produção, 2026-12-16)

| Objeto | Valor |
| --- | --- |
| `pg_publication.puballtables` (`supabase_realtime`) | `false` |
| tabelas publicadas | 11 |
| `quote_items.relrowsecurity` | `true` |
| policies SELECT de `quote_items` | 4 `quote_items_*_scope` (vendedor / supervisor / organização / `can_view_all_sales()`) |

## O que entra

1. **`20261213050000_db25_quote_items_no_realtime.sql`** — adiciona `quote_items` à
   publicação depois de verificar no catálogo: publicação seletiva (`NOT puballtables`),
   `relkind IN ('r','p')`, `relrowsecurity = true` e policy `polcmd IN ('r','*')` cujo
   `polroles` inclua `authenticated` (ou `PUBLIC`). Falha com `RAISE EXCEPTION` em vez
   de publicar às cegas; `ADD TABLE` só quando ainda não publicada.
2. **`20261213060000_db25_hardening_realtime_mede_exposicao.sql`** — corrige o sinal do
   card de hardening. Antes `realtime_isolation_ok` contava tabelas *sensíveis*
   publicadas (`discount_approval_requests`, `kit_variants`, `kit_comments`) e ficava
   vermelho para sempre, porque publicá-las foi decisão da migration
   `20261118130100`. Agora mede o risco real: tabela publicada **sem RLS ou sem policy
   de leitura**, e passa a reportar `realtime_published_count` e
   `realtime_unprotected_tables`. `check_hardening_status()` e
   `snapshot_hardening_status()` continuam admin-only.
3. **`src/components/admin/security/HardeningHealthCard.tsx`** — rótulo "Realtime
   protegido", mostra o total publicado quando está tudo protegido e lista as tabelas
   desprotegidas quando não está.
4. **`scripts/qa/realtime-publication.json`** — lista viva (12 tabelas) + tabelas
   proibidas, com motivo.
5. **`scripts/qa/check-realtime-coverage.mjs`** — guarda offline: cruza o que o `src`
   assina com a lista e falha quando o código assina tabela fora da publicação ou
   quando uma tabela com segredo aparece publicada. Publicada sem consumidor sai como
   aviso.
6. **Testes** — 18 de contrato das migrations + 12 da guarda.

## Por que `integration_credentials` continua proibida

`postgres_changes` entrega a linha completa ao navegador antes de qualquer filtro de
JavaScript. Publicar `integration_credentials` vazaria `secret_value`; é o que
documenta `src/components/admin/connections/CredentialsChangedBanner.tsx:75`, e por
isso o banner usa o `secrets-manager`.

## Exceção registrada

`20261118130100_enable_scoped_business_realtime.sql` continua listando
`integration_credentials` em `target_tables` porque migrations são imutáveis (teste de
imutabilidade do repo). A lista correta passa a ser o JSON de `scripts/qa/`.

## Verificação

| Passo | Resultado |
| --- | --- |
| migrations em produção dentro de `BEGIN…ROLLBACK` (`ON_ERROR_STOP=1`) | sem erro; `quote_items` presente em `pg_publication_tables`; rollback limpo |
| `node scripts/qa/check-realtime-coverage.mjs` | `12 tabela(s) assinadas, 12 publicadas, 0 faltando` · exit 0 |
| `vitest run tests/migrations/db25-realtime-quote-items.test.ts tests/scripts/realtime-coverage.test.ts tests/scripts/hardening-db32-cron-e-mfa.test.ts` | 32/32 |
| `node scripts/db/apply-sicoob-migrations.mjs --verify-files` | exit 0, ambos os hashes registrados |

## Pendência conhecida

A guarda ainda não está ligada ao CI: editar `.github/workflows/**` é regra 8.
