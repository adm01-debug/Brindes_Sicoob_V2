# DB-28 — Painel de saúde de segurança com status fixo

- Origem: Auditoria (Banco e migrations)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: um relatório de "sistema seguro" que não mede nada pode dar falsa garantia em auditoria.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

agendar a auditoria de RLS, calcular o status em vez de fixá-lo e ligar a uma tela, ou remover.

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

## Remedição 2026-12-17 (verificação própria, incluindo produção)

O status fixo morreu no banco, não só na tela:

- migration `20261207220000_calcular_status_saude_seguranca_db28.sql` **está aplicada** (ledger
  `supabase_migrations.schema_migrations`);
- `check_security_health()` em produção retorna `jsonb` e calcula **5** estados no corpo da função
  (`UNKNOWN`, `STALE`, `SECURE`, `DEGRADED`, `AT_RISK`) — não há literal fixo;
- `DatabaseIntegrityCard.tsx:151-176` recai no recálculo pelos achados quando o status vem desconhecido, e está
  montado em `src/pages/admin/AdminSegurancaAcessoPage.tsx:195`.

Nada pendente.
