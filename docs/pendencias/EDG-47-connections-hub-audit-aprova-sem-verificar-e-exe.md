# EDG-47 — `connections-hub-audit` aprova sem verificar e executa rotinas

- Origem: Saúde / monitoramento (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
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

- RESOLVIDO
