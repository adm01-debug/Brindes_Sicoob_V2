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

- NAO INICIADO

## Execucao (EDG-43)

### Medido antes

O monitor **existia e estava agendado**: `sicoob-error-monitor` roda a cada 5 min
(`20261206233000_agenda_monitor_de_erros.sql`, credencial interna via Vault, edge com
`verify_jwt = false`). A ficha estava certa no que faltava: **nada era persistido**.

| Peca | Antes |
| --- | --- |
| `error-monitor` (edge) | conta erros, avisa admins, devolve `ok` — nao grava nada |
| historico | nao existia; so log estruturado, que expira |
| "monitor cego" | indistinguivel de "sem erro": telemetria parada tambem conta 0 |

Esse ultimo ponto nao e teorico: nos comentarios de `20261209110000_qa_block_monitor_runs.sql`
consta que a telemetria ficou **parada de 04/12/2026 a 09/12/2026** e nada avisou.

### Implementado

| Peca | O que faz |
| --- | --- |
| `public.error_monitor_runs` | uma linha por verificacao: trigger (cron/manual), quem acionou, janela, `error_count`, `threshold`, `alerted`, `notified_count` e `error_message` |
| RLS + grants | leitura por `can_view_telemetry()`, escrita so `service_role`, `anon` sem SELECT |
| `error-monitor/verificacao.ts` | decisao extraida para modulo puro: alerta, gravacao, o que conta como "monitor cego" |
| `error-monitor/index.ts` | grava em toda saida: alerta enviado, sem erros **e falha de leitura da telemetria** |

O `error_message` e o que fecha a lacuna: quando a leitura da telemetria falha, a
execucao fica registrada **com o erro**. Uma sequencia de linhas sem erro passou a
significar "eu olhei e estava limpo".

### Evidencia

| Prova | Resultado |
| --- | --- |
| `deno check` na edge | exit 0 |
| `verificacao.test.ts` | **7/7** (sem erro, abaixo do limite, no limite, falha de telemetria, `alerted` so com envio, cron vs manual, contagem invalida) |
| migration 1a execucao | 0 erros |
| migration 2a execucao | 0 erros (idempotente) |
| insert valido / trigger invalido | `insert=3 recusa=recusou trigger invalido linhas=1` |
| leitura por `authenticated` | permitida |
| leitura por `anon` | `anon recusado` |
| escrita por `authenticated` | `escrita recusada` |

Banco descartavel `edg43` apagado.

### Nao verificado

- A edge nao foi publicada: sem credencial Supabase nesta sessao, e o teto de funcoes
  (`402 function.max_count`) bloqueia deploys. Codigo provado por `deno check` + testes.
- A tabela nao existe em producao ate a migration ser aplicada pelo caminho oficial.
