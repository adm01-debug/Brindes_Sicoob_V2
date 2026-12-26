# PLA-T074 — Ingestão e quarentena documental

- Origem: Fase 8 — Arte, documentos e integrações (Plano de encerramento (100 etapas))
- Status auditoria: IMPLEMENTADO | Prioridade: P2 | Esforco: P
- Impacto no negocio: arquivos órfãos acumulam custo e podem expor dados.

## Estado real conferido (2026-12-22)

A ingestão e a quarentena já existiam: `sicoob-document-ingest` sobe para
`sicoob-document-quarantine`, roda o scanner, e só publica em
`sicoob-order-documents` com registro em tabela (`sicoob_document_registry`,
`sicoob_order_artwork_versions`, `sicoob_order_invoices`,
`sicoob_order_shipments`). O que faltava era **recolher** o que a ingestão
deixava para trás:

- `removeUploadedObject` só registra `cleanup_failed` (`index.ts:48-62`);
- registro `unknown` preserva os objetos de propósito para reconciliação
  (`index.ts:249-252`);
- queda da requisição entre o upload da quarentena e o registro.

Entregue nesta rodada:

- `supabase/functions/sicoob-document-orphans/policy.ts` — regra pura: layout
  reconhecido (quarentena com 4 segmentos, final com 3), idade mínima de 6h
  (upload em voo nunca é órfão), só apaga o que nenhuma tabela cita ou cujo
  pedido não existe mais. Objeto citado é documento vivo e nunca é tocado.
- `supabase/functions/sicoob-document-orphans/index.ts` — handler interno
  (`x-sicoob-internal-secret`, teto por IP, sem detalhe de erro ao chamador);
  lista recursivamente os dois buckets e monta o conjunto de referências de
  todas as colunas que apontam para eles, incluindo
  `sicoob_order_payments.receipt_url`.
- `supabase/functions/sicoob-document-orphans/policy.test.ts` — 14 testes
  Deno, incluindo o **ensaio de interrupção** (lote recusado pelo Storage não
  derruba os demais, nada referenciado entra no plano) e idempotência da rodada.
- `supabase/migrations/20261222120000_pla_t074_coleta_orfaos_storage.sql` —
  `run_sicoob_document_orphans()` + `cron.schedule('sicoob-document-orphans',
  '12 5 * * *')`.
- Publicação declarada: manifesto de autorização de edge, `config.toml`
  (`verify_jwt = false`), allowlist `scripts/ci/verify-supabase-functions-published.mjs`
  e laço do workflow `deploy-sicoob-functions.yml`.

## O que falta (fora do meu alcance)

- **Aplicar a migration em produção e publicar a edge** — migration + workflow
  = decisão do dono. Além disso o deploy de função nova está bloqueado pelo
  teto do plano Supabase (erro 402 `function.max_count`).
- Retenção formal com responsável e teste de restauração: seguem em
  `SIC-101`, que não é resolvida por esta rotina (a coleta não apaga
  documento referenciado).

## Camadas afetadas

- `supabase/functions/sicoob-document-orphans/` (nova edge interna)
- `supabase/migrations/20261222120000_pla_t074_coleta_orfaos_storage.sql`
- `supabase/config.toml`, `supabase/functions/_shared/edge-authz-manifest.ts`
- `.github/workflows/deploy-sicoob-functions.yml`, `scripts/ci/verify-supabase-functions-published.mjs`
- `tests/scenarios/workers-internos-seguros.mjs`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`
- Documento citado por qualquer tabela nunca é apagado pela coleta.
- Upload com menos de 6h não é órfão.
- Falha do Storage não interrompe os outros lotes e o próximo ciclo recomeça
  do estado real do bucket.

## Raio de impacto

- Buckets `sicoob-document-quarantine` e `sicoob-order-documents` (ambos privados).
- Nenhuma tabela é escrita; a rotina só lê.

## Dependencias

- `dispatch_internal_edge` + segredos do Vault `sicoob_project_url` e
  `sicoob_internal_function_secret` (já usados pelos demais crons).

## Criterio de aceite

- [x] Órfão com pedido existente e sem referência é recolhido.
- [x] Arquivo referenciado, de qualquer idade, é preservado.
- [x] Caminho fora do layout é só reportado, nunca apagado.
- [x] Falha de Storage em um lote não derruba a rodada nem apaga referenciado.
- [ ] Rodada real em produção conferida no log da edge do cron.

## Estado final

- IMPLEMENTADO no repositório; deploy e migration aguardam o dono (regra 8).
