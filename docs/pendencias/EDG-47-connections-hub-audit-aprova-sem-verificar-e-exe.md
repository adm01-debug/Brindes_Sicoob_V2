# EDG-47 — `connections-hub-audit` aprova sem verificar e executa rotinas

- Origem: Saúde / monitoramento (Edge Functions e integrações)
<<<<<<< HEAD
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: P
=======
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
>>>>>>> origin/main
- Impacto no negocio: relatório verde enganoso sobre webhooks que estão quebrados (EDG-15).

## Estado real conferido

**RESOLVIDO.** A auditoria deixou de aprovar por conta própria; o veredito sai de evidência:

| Peça | Onde |
| --- | --- |
| Evidência operacional | `connections-hub-audit/index.ts:142` chama a RPC `get_connections_hub_operational_evidence` |
| Cron real | `:57` — o nome do job é conferido contra `cron.job` de produção (inclusive o nome antigo `webhook-logs-cleanup-daily`, que existiu antes da renomeação) |
| Ping | `:133` — sem URL/chave, o resultado é `{ ok: false, detail: "ambiente sem URL/chave para probe" }`; não há caminho que devolva sucesso sem ter tentado |
| Veredito | `:118` — `ok: !error`, derivado da consulta |

`ok` só é verdadeiro quando a leitura deu certo. Ambiente sem credencial aparece como falha explicada, não como
aprovação.

## O que falta (auditoria)

Nada. Não existe mais caminho que aprove sem consultar.

## Camadas afetadas

- supabase/functions/connections-hub-audit/index.ts:118,133,142, e RPC get_connections_hub_operational_evidence

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

<<<<<<< HEAD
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

=======
- RESOLVIDO
>>>>>>> origin/main
