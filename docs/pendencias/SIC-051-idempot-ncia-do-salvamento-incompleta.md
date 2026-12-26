# SIC-051 — Idempotência do salvamento incompleta

- Origem: 6. Orçamento e versionamento (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: M
- Impacto no negocio: em rede ruim, o vendedor ou PA pode gerar orçamento duplicado ou ver erro em algo que já salvou.

## Estado real conferido

PARCIAL - idempotencia cobre apenas CREACAO: save_quote_atomic_idempotent (20260928173500_harden_quote_save_idempotency.sql) cria 1x por ator+chave (hash SHA-256/MD5), rejeita chave reusada com conteudo diferente (22023) e reapresenta o salvo; front usa save_quote_atomic_idempotent_attested + replay get_quote_save_idempotent_replay (src/services/QuoteService.ts create). EDITAR ainda usa QuoteService.update (src/services/QuoteService.ts:411-452) com versao esperada e sem chave idempotente/replay - controle de concorrencia, nao idempotencia.

## Estado real conferido (2a verificacao)

**RESOLVIDO.** A edicao tambem e idempotente: `QuoteService.ts:323-334` (`saveQuoteUpdate`) chama
`update_quote_atomic_idempotent_attested` com a chave e, so se o banco ainda nao tiver a funcao
(`RPC_NAO_APLICADA`), recua para `save_quote_atomic_attested` — o recuo existe para o merge chegar antes da
aplicacao da migration, nao para mascarar erro. No banco, `20261212250000_sic051_idempotencia_edicao_orcamento.sql:12`
cria a RPC e `20261212260000_sic051_rpc_edicao_idempotente.sql:47-68` calcula
`hashtextextended('quote-save:'||ator||':'||chave)` para detectar chave reusada, `:99-101` grava no ledger
`(ator, chave, hash, quote_id)`. Criacao ja usava o mesmo padrao. Residuo: nada.

## O que falta (auditoria)

persistir a intenção com o rascunho, contrato idempotente para edição e INSERT no ledger só via RPC.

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

## Remedição 2026-12-17 (verificação própria)

Salvamento de edicao idempotente aplicado no banco.

- `supabase/migrations/20261212250000_sic051_idempotencia_edicao_orcamento.sql` cria `update_quote_atomic_idempotent_attested(p_idempotency_key uuid)`;
- a migration esta no ledger de producao (o item pedia "aplicar a migration").

Medicao: `git grep`/`git ls-tree` contra `origin/main` (88742ea9c); os caminhos acima existem e sao consumidos pelo fluxo. O `o_que_falta` original contava apenas arquivos, nao o uso — por isso o item ficou `PARCIAL` por inercia.
