# DB-34 — Processador de exportação v3 marca job concluído sem gerar arquivo

- Origem: Segurança/RBAC (Banco e migrations)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: se alguém a chamar por engano, os pedidos de exportação aparecem como prontos e o arquivo nunca existe.

## Estado real conferido

**RESOLVIDO — a função foi desativada em duas camadas.** A ficha pedia "remover a função (ou revogar `EXECUTE`)"; as duas coisas foram feitas.

| Camada | Arquivo | Efeito |
| --- | --- | --- |
| Revogação de ACL | `supabase/migrations_archive/2026-12/20261206050000_revoga_process_export_queue_v3.sql:13-15` | tira `EXECUTE` de `PUBLIC`, `anon`, `authenticated` **e** `service_role` |
| Recusa ativa | `supabase/migrations/20261207180000_desativar_export_queue_v3.sql:18-24` | o corpo passa a `RAISE EXCEPTION ... ERRCODE feature_not_supported` |

O comentário da migration (`:3-12`) registra a causa raiz: o corpo fazia `UPDATE status='completed'` com o comentário
literal *"Simulacao de conclusao (o processamento real PDF/Excel seria assincrono)"*. O processador **real** é a edge
`process-batch-export`, que grava no bucket `exports` antes de marcar `completed`.

Nenhum cron, edge ou tela chama `process_export_queue_v3` (grep em `supabase/` e `src/` só encontra migrations e o baseline).
A versão simulada fica preservada em comentário na migration, para reconstruir histórico se preciso.

## O que falta (auditoria)

Nada. A função não é mais chamável por ninguém e, se for, falha alto em vez de mentir.

## Camadas afetadas

- supabase/migrations/20261207180000_desativar_export_queue_v3.sql, supabase/migrations_archive/2026-12/20261206050000_revoga_process_export_queue_v3.sql

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- RESOLVIDO
