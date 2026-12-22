# Resgate de trabalho de agentes encontrado em bancos Docker orfaos

Estes arquivos **nao sao migrations** e **nao devem ser aplicados automaticamente**.
Cada `.sql` traz a definicao (DDL) de objetos que existiam em bancos de teste criados por agentes
(volumes Docker orfaos) e que **nao apareciam em nenhuma migration** deste repositorio nem de outro.

Foram preservados aqui para nao se perder nada antes da limpeza desses volumes. Muitos itens sao
sondas descartaveis (`dbg*`, `trg1`, `nova3`...). Outros podem ser trabalho real; revisar e, se for o
caso, transformar em migration propria.

Backup completo (esquema + dados logicos de todos os bancos auditados): `D:\Backups\docker-db-dumps-20261221`.

| Arquivo (hash do esquema) | Bancos que o continham | Objetos |
|---|---|---|
| `025e51429d08.sql` | 1 | TRIGGER:tg_sonda_teto |
| `1b0af37ae6b4.sql` | 3 | TRIGGER:quote_discount_guard, FUNCTION:validate_discount_before_pending, FUNCTION:bump_quote_row_version |
| `4c79f431c6cf.sql` | 1 | TRIGGER:validate_status |
| `5425ebb81fb4.sql` | 1 | TRIGGER:tr_fail_kit_quote_item, FUNCTION:fail_kit_quote_item |
| `60c06082b9eb.sql` | 1 | TABLE:admin_audit_log_y2028 |
| `66be9a371a7c.sql` | 8 | FUNCTION:generate_quote_number_for_qa |
| `a989659d2f1f.sql` | 1 | FUNCTION:tg_ceiling_lock, TRIGGER:trg_ceiling |
| `ca0b2bcbaece.sql` | 1 | TABLE:ocoes |
| `d5af83bd9679.sql` | 1 | TRIGGER:tr_fail_reorder_item, FUNCTION:fail_reorder_item |
| `e3be7794a5c0.sql` | 5 | TABLE:actor_status |
| `f356e2ca4878.sql` | 4 | TRIGGER:webhook_dispatch_orders, TRIGGER:webhook_dispatch_kit_shares, TRIGGER:webhook_dispatch_discounts |
