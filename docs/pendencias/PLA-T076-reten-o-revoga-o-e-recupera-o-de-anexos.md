# PLA-T076 — Retenção, revogação e recuperação de anexos

- Origem: Fase 8 — Arte, documentos e integrações (Plano de encerramento (100 etapas))
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: link de arte vazado continua válido por uma semana; não há regra de descarte (LGPD).

## Estado real conferido

O prazo por bucket já existia (SIC-101, `src/lib/sicoob/storage-retention.ts`) com
descarte executado por `scripts/sicoob/storage-gc.mjs`. O que faltava: a URL
assinada de qualquer anexo privado valia **7 dias**
(`PRIVATE_STORAGE_URL_TTL_SECONDS = 60*60*24*7`), o que transforma um link
vazado em acesso quase permanente; não havia como revogar um arquivo sem apagá-lo;
e não existia ensaio que provasse que o acervo ainda abre.

## O que foi implementado

**URL assinada de 1 h** — `src/lib/private-storage.ts:17`. O cache renova a URL
sozinho (chave bucket+path, 60 s de folga antes de expirar), então a experiência
não muda; o que muda é o dano de um link vazado: de 7 dias para 1 hora.

**Banco — `supabase/migrations/20261230120000_pla_t076_retencao_revogacao_recuperacao.sql`**

- `sicoob_attachment_retention`: registro por objeto (`bucket`, `object_path`), com
  `motivo`, autor e data da revogação, e trilha de restauração. Leitura por admin
  ou por competência de expedição no pedido; escrita só por RPC.
- `pla_t076_politica_retencao(bucket)`: prazo e `guarda_legal` por bucket,
  espelhando `SICOOB_BUCKETS`; bucket sem política é recusado.
- `register_sicoob_attachment_retention` (idempotente),
  `revoke_sicoob_attachment`, `restore_sicoob_attachment`.
  Regras: documento com guarda legal só sai por `pedido_lgpd`; motivos
  `pedido_lgpd` e `envio_indevido` exigem detalhe de 20+ caracteres; restaurar
  só dentro da carência de 30 dias — depois, exige backup.
- `get_sicoob_attachment_retention`: prazo declarado ao titular (LGPD), data de
  expurgo e dias restantes.
- `list_sicoob_attachment_retention_sample`: amostra dos registros mais antigos
  vigentes, restrita a administradores.

**Front**

- `src/lib/sicoob/storage-retention.ts`: `validarRevogacao`, `podeDesfazerRevogacao`,
  `calcularExpurgo`, `avaliarEnsaioDeRecuperacao`, `amostraDoEnsaio`,
  `MOTIVOS_REVOGACAO` com rótulos.
- `src/hooks/sicoob/useAttachmentRetention.ts` — leitura, revogação e restauração
  por RPC.
- `src/components/sicoob/orders/AttachmentRetentionCard.tsx` — estado da guarda,
  prazo, motivo e as ações; montado abaixo de cada nota fiscal em
  `OrderInvoicesTab.tsx`.

**Ensaio de recuperação** — `scripts/sicoob/storage-recovery-drill.mjs`: pega os
registros mais antigos, assina URL de 60 s (prova sem baixar conteúdo) e
classifica falha em `ausente` / `sem_permissao` / `erro`, com a ação a tomar em
cada caso. Sai com código 1 quando algo não abre — serve de job periódico.

## Criterio de aceite

- [x] Prazo de URL adequado (1 h, com renovação transparente).
- [x] Política de retenção por tipo, com guarda legal respeitada.
- [x] Revogação sem apagar, com carência de 30 dias e restauração.
- [x] Ensaio de recuperação executável e com código de saída.

## Verificado

- `check-migration-safety` — 19 migrations, nenhum achado.
- `check-sql-dialect` — 19 migrations, nenhum achado.
- `npx tsc --noEmit -p tsconfig.app.json` — limpo.
- `npx eslint` nos arquivos tocados — 0 erros.
- `npx vitest run tests/lib/attachment-retention.test.ts tests/lib/private-storage*.test.ts`
  — 8 novos passando, 34 no total da suíte tocada, nenhuma regressão.

## NÃO VERIFICADO

- Migration não aplicada; sem credencial do Supabase.
- O ensaio nunca rodou contra produção (falta `SUPABASE_SERVICE_ROLE_KEY` aqui).
- `register_sicoob_attachment_retention` ainda não é chamado pelos fluxos de
  upload existentes; até isso acontecer, o acervo antigo não aparece na amostra.

## Riscos residuais

- Documentos já existentes não têm linha de retenção. O caminho é chamar o
  registro no upload ou fazer backfill a partir de `sicoob_document_registry`.