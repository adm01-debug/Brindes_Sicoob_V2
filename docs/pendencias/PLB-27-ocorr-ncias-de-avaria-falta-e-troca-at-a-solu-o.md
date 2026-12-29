# PLB-27 — Ocorrências de avaria, falta e troca até a solução

- Origem: Distribuição, entrega e recebimento (Plano original, benchmark e backlog)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: G
- Impacto no negocio: pedidos com problema ficam parados para sempre e a cooperativa cobra por fora.

## Estado real conferido

IMPLEMENTADO (backend em 10/12/2026, tela em 24/12/2026)

Banco e regra de negocio nas tres migrations da PLB-27:

| Migration | O que entrega |
| --- | --- |
| `20261210120000_plb27_ocorrencias_de_pedido.sql` | `sicoob_order_incidents` e `sicoob_order_incident_events`; `sicoob_open_order_incident` e `sicoob_transition_order_incident` |
| `20261213130000_plb27_baixa_ocorrencia_por_item.sql` | `sicoob_register_incident_item_outcome` e `sicoob_revoke_incident_item_outcome` |
| `20261218220000_plb27_baixa_ocorrencia_reenvio.sql` | reenvio da mesma ocorrencia ao mesmo item atualiza a baixa em vez de somar |

O dominio no banco cobre o pedido inteiro: categoria `avaria|falta|troca|atraso|divergencia`,
status `aberta|em_analise|aguardando_cooperado|resolvida|recusada|reaberta`,
solucao `reposicao|coleta|credito|reembolso|sem_acao`, protocolo unico, evidencias ate 5,
descricao de 10 a 4000 caracteres e prazo de 30 dias para reabrir. Resolver ou recusar exige
`sicoob_actor_can_manage_fulfillment`.

A tela entrou em 24/12/2026 (PR #1219), porque ate entao nenhum arquivo de `src/` referenciava
`sicoob_order_incidents` e a ocorrencia so podia ser aberta por SQL:

| Camada | Arquivo |
| --- | --- |
| Servico | `src/services/sicoob/incidentService.ts` |
| Tela | `src/components/orders/OrderIncidentsPanel.tsx`, montado em `OrderDetailSheet.tsx` |
| Teste | `tests/services/sicoob/incidentService.transicoes.test.ts` (8 casos) |

## O que falta (auditoria)

Nada bloqueante. Evolucoes possiveis, nenhuma delas necessaria para a ficha fechar:
ocorrência com protocolo, categoria, evidência (foto), investigação, solução (reposição, coleta, crédito), discordância e reabertura, e baixa do pedido ao resolver.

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
