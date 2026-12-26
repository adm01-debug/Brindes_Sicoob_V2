# EDG-43 — Monitores de erro sem execução e sem substituto

- Origem: Saúde / monitoramento (Edge Functions e integrações)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: M
- Impacto no negocio: rajadas de erro e vazamentos de RLS só são notados quando alguém abre o painel.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

um monitor agendado único que persista resultado e notifique (corrigindo a coluna), dentro da capacidade disponível.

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

- IMPLEMENTADO, PENDENTE DE APLICACAO. `20261226134300_edg43_monitor_unico_de_erros.sql` troca o cron
  `sicoob-error-monitor` (inativo em produção) por `record_error_monitor_run()` em SQL: grava em
  `qa_block_monitor_runs` e avisa admin/dev em `workspace_notifications`; o botão "Verificar agora" usa a RPC
  `run_error_monitor_now()`. Nenhuma edge nova.
- A mesma migration revoga o INSERT direto do cliente em `query_telemetry` (permitia forjar o alerta); gravam
  apenas o `service_role` e `record_platform_failure`. Esta RPC segue aberta a usuário logado: 10 chamadas
  geram um aviso de pico (no máximo 1 por hora).
- **Lacuna: violação de RLS não é monitorada.** Nada grava `query_telemetry.is_rls_violation`, e o único
  caminho do front (`useErrorHandler` -> `telemetry_events`) não é usado por nenhuma tela (0 linhas
  `database_error` em produção, 26/12/2026). A regra das edges não foi portada.
- Regra "telemetria parada" não foi portada: `query_telemetry` só recebe anomalia (2005 de 2017 janelas de
  10 min vazias em 14 dias, medido em 26/12/2026), então ela acusaria quase sempre.
- Falta: entrada na allowlist do aplicador + dispatch `APLICAR`; dono decidir a remoção das edges
  `error-monitor` e `qa-block-monitor` (nunca publicadas, sem uso após isto). `monthly-health-report` já
  persiste e envia (DOC-34).
