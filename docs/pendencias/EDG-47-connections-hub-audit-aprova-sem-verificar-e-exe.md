# EDG-47 — `connections-hub-audit` aprova sem verificar e executa rotinas

- Origem: Saúde / monitoramento (Edge Functions e integrações)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: P
- Impacto no negocio: relatório verde enganoso sobre webhooks que estão quebrados (EDG-15).

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

consultar `cron.job` via RPC de leitura, testar funções por ping e remover efeitos colaterais.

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

- **PRONTO (conferido em codigo).** A auditoria nao aprova por presuncao em nenhum dos quatro eixos:
  1. **Tabelas:** `select("*", { count: "exact", head: true })` por tabela; erro vira `ok:false` com a
     mensagem real (`:114-127`).
  2. **Funcoes:** `probeEdgeFunction` faz OPTIONS — confirma que o endpoint esta implantado **sem executar a
     operacao principal**; 401/403/405 contam como endpoint existente (`:129-141`). Isso resolve o "executa
     rotinas" da ficha.
  3. **Cron:** le `cron.job` pela RPC somente-leitura `get_connections_hub_operational_evidence`
     (`supabase/migrations/20261118130000_harden_storage_and_public_favorites_acl.sql:178`) e exige
     `isCronEvidenceHealthy` com idade maxima (`:144-167`).
  4. **Triggers:** exige `enabled` **e** `function_name === "dispatch_quote_webhook_event"` (`:169-185`).
- **O ponto central da ficha:** quando a RPC falha ou falta, `evidenceUnavailable` faz todo check de cron e
  trigger sair **vermelho** com o motivo (`:147-149`), em vez de verde por presuncao — o comentario no
  codigo diz isso explicitamente (`:143-146`). O score e `passed/total`, sem constante.
- **NAO VERIFICADO em runtime:** a edge nao foi chamada nesta sessao; nao foi observado o relatorio real
  contra o banco de producao.

