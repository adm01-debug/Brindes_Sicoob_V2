# SIC-101 — Retenção, revogação, descarte e órfãos no Storage

- Origem: 11. Ingestão de documentos (Fluxos Sicoob)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: documentos fiscais e de entrega sem regra de guarda; risco legal e de custo.

## Estado real conferido

Não havia **nenhuma** regra de retenção escrita: `git grep` por
`storage_retention`/`orphan` só encontrava relatórios de auditoria em `docs/`.
A única varredura de órfãos que existia (`scripts/auditoria-orfaos/`) é de
**arquivos de código em `src/`**, não de objetos no Storage.

Os buckets do fluxo Sicoob (`supabase/functions/sicoob-document-ingest/index.ts:13-14`)
e a arte (`src/services/quoteItemArtVersionService.ts`, `ART_FILES_BUCKET`)
cresciam sem prazo, sem responsável e sem coleta.

## O que foi feito

**Regra** — `src/lib/sicoob/storage-retention.ts`, pura e testável:

| Bucket | Prazo | Motivo | Registro |
| --- | --- | --- | --- |
| `sicoob-order-documents` | 5 anos | documento fiscal / comprovante de entrega | `sicoob_document_registry.final_path` |
| `sicoob-document-quarantine` | 7 dias | quarentena de inspeção | `sicoob_document_registry.quarantine_path` |
| `mockup-art-files` | 2 anos | arte do cooperado, prazo declarado | `art_file_attachments.file_path` |

`decidirDescarte` define órfão (objeto sem linha no registro, depois de 24h de
carência), expirado (registrado, passou do prazo) e o resto preserva. Data
ilegível nunca leva a exclusão.

**Executor** — `scripts/sicoob/storage-gc.mjs`. Só relata por padrão; apaga com
`--executar` e teto `--limite` (padrão 200).

**Runbook** — `docs/RUNBOOKS/STORAGE_GC.md`, com a ordem recomendada para a
primeira execução em produção.

## O que NÃO foi feito, e por quê

- **Job automático (cron)** — não criei de propósito. A primeira varredura em
  produção precisa ser assistida: se a regra de órfão estiver errada, um cron
  apaga em silêncio. Depois de uma execução conferida, vale transformar em
  `pg_cron` ou workflow agendado. Fica registrado como próximo passo.
- **Revogação de acesso por linha** — a leitura já passa por RLS no registro;
  o objeto é servido por URL assinada gerada a partir da linha. Não há
  permissão de Storage a revogar separadamente.

## Camadas afetadas

- Storage (3 buckets), `sicoob_document_registry`, `art_file_attachments`, scripts de operação

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`
- Documento fiscal tem guarda legal; arte não. Prazo diferente por bucket é intencional.
- Nenhuma exclusão automática sem `--executar` explícito.

## Raio de impacto

- Leitura total de 3 buckets e 2 tabelas (service_role)
- Nenhuma alteração de policy ou de schema

## Dependencias

- Credencial de service_role no ambiente de execução

## Criterio de aceite

- Toda decisão de descarte vem da regra testada
- Sem `--executar` o script não apaga
- Objeto com data ilegível é preservado
- `tests/lib/sicoob/storage-retention.test.ts` verde

## Verificação executada

- `npx vitest run tests/lib/sicoob/storage-retention.test.ts` → 8/8
- `node --check scripts/sicoob/storage-gc.mjs` → sintaxe ok
- `node scripts/sicoob/storage-gc.mjs` sem credencial → sai com código 2 e a mensagem esperada
- `node scripts/check-typecheck-baseline.mjs` → 0/0
- `node scripts/check-eslint-baseline.mjs` → 4 globais (herdados), sem regressão
- **NÃO VERIFICADO**: execução real contra os buckets de produção (sem service_role nesta sessão).

## Estado final

- PRONTO — regra, executor, runbook e testes. Falta rodar o relatório em produção e decidir sobre o cron.
