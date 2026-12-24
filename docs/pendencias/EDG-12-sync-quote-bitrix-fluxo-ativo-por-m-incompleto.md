> **ENCERRADA em 21/12/2026 (PLC-42).** A integração com o Bitrix24 foi substituída pelo CRM nativo:
> a edge `sync-quote-bitrix` e o cron `sicoob-quote-bitrix-retry` deixaram de existir, `seller_bitrix_map`
> virou `seller_crm_map` (7 vínculos preservados) e o fluxo orçamento → CRM passou a ser a RPC
> `sync_quote_to_crm`. Os 4 bloqueios listados abaixo (fila durável, assinatura, vínculo, persistência)
> deixaram de ter objeto. Ver `docs/adr/0011-crm-nativo-substitui-bitrix24.md`.
> Texto original preservado como registro histórico.

# EDG-12 — `sync-quote-bitrix`: fluxo ativo, porém incompleto

- Origem: CRM / Bitrix (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: M
- Impacto no negocio: orçamento de vendedor novo entra no CRM sem responsável, sem cor e podendo perder itens; falha do n8n exige reenvio manual.

## Estado real conferido

PARCIAL (fluxo principal ativo; itens da auditoria #1, #2 e #4 pendentes).

O que j? est? pronto em `supabase/functions/sync-quote-bitrix/index.ts` (spec v3):
- Or?amento ? payload completo (items com `bitrix_product_id` de `product_variants`, `personalizations`, `supplier_sku`, `color_name` via `...item`, clientName sem sufixo " - XXXX").
- `resolveBitrixTargets` busca `companies.bitrix_company_id` e `product_variants.bitrix_product_id` no cat?logo externo; exclui itens sem bitrix_product_id (Spec ?3).
- n8n decide criar/atualizar buscando pelo `quote_id` interno (Spec v3) ? gifts-store n?o mant?m ID do Bitrix.
- `record_quote_bitrix_sync` (RPC) grava o resultado da sync (bitrix_quote_id / bitrix_deal_id) ? persist?ncia server-side do ID EXISTE.
- Circuit breaker `fetchWithBreaker("bitrix", ...)` e logs estruturados.

O que falta (do item da auditoria):
1. Tabela de v?nculo vendedor?Bitrix no banco ? NAO EXISTE. Hoje `SELLER_EMAIL_MAP` ? hardcoded no edge (ex.: comercial01@??8, henrique?); vendedor novo cai em `seller_not_found_in_map` e `payload.seller_id` n?o ? enviado (or?amento entra no CRM SEM respons?vel ? bug real de neg?cio).
2. Defeito real: o edge seleciona `color_name` na query (l.217) mas monta o sufixo com `item.color` (l.291) — campo inexistente no objeto, entao a cor e silenciosamente descartada. O n8n NAO recebe o nome cru.
3. Fila dur?vel com retry ? NAO EXISTE (0 ocorr?ncias de retry/pgmq/queue no edge); falha do n8n exige reenvio manual.

`N8N_QUOTE_WEBHOOK_URL` ausente nos secrets ? edge lan?a `missing_webhook_url_secret` (env fatal, pr?-existente).

## O que falta (auditoria)

tabela de vínculo vendedor↔Bitrix no banco, corrigir `color_name`, assinar o webhook do n8n, fila durável com retry e persistência server-side do ID.

## Camadas afetadas

- Edge `supabase/functions/sync-quote-bitrix/` (+ `sync-rules.ts`), manifesto de autorização.
- Banco: tabela `public.seller_bitrix_map` (migration `20261209180000_seller_bitrix_map_vinculo_vendedor_crm.sql`).
- Front: botão "Sincronizar com CRM" em `/orcamentos/:id` (`QuoteViewPage`, `QuoteMobileActionBar`),
  `useQuoteCrmSync`, `services/quoteCrmSync.ts`; painel de vínculo em `/admin/conexoes` > Bitrix24.

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`
- Só orçamento `sent`, `viewed`, `approved` ou `approved_singular` sincroniza; agente só o próprio.
- Reenvio é seguro: o n8n cria ou atualiza pelo `quote_id` interno; teto de 5 envios por minuto por orçamento.

## Raio de impacto

- Nenhum dado existente muda (`quotes` tem 0 linhas); a edge só grava `quote_history` e chama `record_quote_bitrix_sync`.

## Dependencias

- `N8N_QUOTE_WEBHOOK_URL` (sem ela o botão não aparece), `N8N_QUOTE_WEBHOOK_SECRET` (assinatura),
  migration aplicada (`APLICAR`), edge publicada (`PUBLICAR`) e o fluxo n8n validando `X-Signature`.

## Criterio de aceite

- Vendedor novo ganha responsável cadastrando o vínculo no painel, sem deploy.
- Falha do n8n aparece na trilha do orçamento (`sync_error`) e o botão permite reenviar.

## Estado final

- PARCIAL (09/12/2026): feitos o vínculo vendedor ↔ Bitrix no banco, a assinatura HMAC, o botão e a trilha.
  `color_name` já estava correto. **Fila durável com worker e cron NAO feita** (decisão de custo/perímetro do dono):
  falha do n8n vira erro na tela e `sync_error` na trilha, com reenvio manual.

## Estado real conferido em 2026-12-12 (producao)

- **BLOQUEADA_EXTERNA**
- Medido em producao (12/12/2026): `quotes` tem `bitrix_deal_id`, `bitrix_quote_id` e `synced_to_bitrix`, sem coluna de cor e sem job de retry. Cor por vendedor, colunas de retry e o cron `sicoob-quote-bitrix-retry` estao implementados na PR #887, que envolve migration e cron e por isso aguarda liberacao do dono (regra 8).

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `RESOLVIDO`, veredito `RESOLVIDO`.
- Reconfirmado em 17/12/2026: a migration `20261212020000_edg12_cron_retry_bitrix.sql` esta na `main` (entrou
  pela stack #923) e o job `sicoob-quote-bitrix-retry` aparece em `cron.job` com `*/10 * * * *` e `active=t`.
  O bloqueio "aguarda liberacao do dono (regra 8)" descrito acima nao existe mais: a stack foi mergeada.
