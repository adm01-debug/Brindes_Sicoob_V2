# PLA-T085 — Avarias, devoluções e cancelamentos

- Origem: Fase 9 — Logística, campanha e financeiro (Plano de encerramento (100 etapas))
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: G
- Impacto no negocio: avaria deixa de ser e-mail e planilha; prazo e responsável ficam sob controle.

## Estado real conferido

A auditoria dizia "NAO IMPLEMENTADO". Isso estava **errado**: a maior parte da ficha já existia desde o
PLB-27, só não estava registrada aqui.

| Item pedido pela ficha | Onde já existia | Situação |
|---|---|---|
| protocolo | `sicoob_order_incidents.protocol` (`SIC-OC-AAAA-00000`) | já existia |
| decisão | `sicoob_transition_order_incident` com matriz de status | já existia |
| reposição ou crédito | `solucao ∈ {reposicao, coleta, credito, reembolso, sem_acao}` + `sicoob_register_incident_item_outcome` | já existia |
| reabertura | `reaberta` com janela de 30 dias (`INCIDENT_REOPEN_WINDOW_DAYS`) | já existia |
| **responsável** | — | **faltava** |
| **prazo** | — | **faltava** |

Sem prazo a ocorrência fica aberta para sempre; sem responsável ninguém é cobrado. Era exatamente essa a
lacuna que fazia a avaria voltar para o e-mail e a planilha.

## O que foi implementado

### Banco — `supabase/migrations/20261231200000_pla_t085_prazo_e_responsavel_da_ocorrencia.sql`

| Objeto | Papel |
|---|---|
| `responsavel_id`, `prazo_em`, `alerta_prazo_em` | dono da ocorrência, prazo combinado e marca de alerta já emitido |
| índices por responsável e por prazo | a fila de cobrança não varre a tabela inteira |
| trigger `sicoob_order_incidents_prazo_before_write` | ocorrência resolvida ou recusada perde o prazo automaticamente |
| `sicoob_assign_order_incident(id, responsavel, prazo)` | troca dono e prazo **sem** mudar o status; grava a troca em `sicoob_order_incident_events` |
| `sicoob_order_incidents_em_atraso(limit)` | fila de ocorrências abertas com prazo vencido, já filtrada por quem enxerga o pedido |

Decisões de projeto:

- A atribuição é separada do fluxo de status de propósito. Obrigar o operador a mudar status só para
  atribuir faria ele não atribuir nunca.
- Prazo no passado (> 1 dia) é recusado: é erro de digitação, não intenção.
- A troca entra na trilha **mesmo sem mudança de status**, porque é a única prova de quem prometeu o prazo.

### Domínio — `src/lib/sicoob/orderIncidents.ts`

| Função | Papel |
|---|---|
| `INCIDENT_PRAZO_DIAS` | prazo sugerido por categoria (atraso 2, falta 3, avaria 5…) |
| `incidentSuggestedDeadline` | botão "Sugerir prazo" |
| `incidentDeadlineState` | `sem_prazo` / `no_prazo` / `vence_hoje` / `atrasada` / `encerrada` |
| `incidentDeadlineLabel` | texto do selo |
| `incidentHoursLate` | horas de atraso |

### Front

| Arquivo | O que faz |
|---|---|
| `src/hooks/sicoob/useOrderIncidents.ts` | `useAssignOrderIncident`, `useLateOrderIncidents`; tipo ganhou os três campos novos |
| `src/components/sicoob/orders/OrderIncidentAssignment.tsx` | responsável, prazo, "Sugerir prazo" e selo do estado do prazo |
| `src/components/sicoob/orders/OrderIncidentsTab.tsx` | card da ocorrência agora mostra a atribuição |
| `src/pages/sicoob/GestorIncidentsPage.tsx` | fila de ocorrências em atraso, com link para o pedido |
| rota `/gestor/ocorrencias` | registrada em `sicoob-rbac.ts`, `route-matrix.ts`, `role-policy.ts`, menu lateral e breadcrumb |

## Achado à parte corrigido no caminho

O teste `tests/lib/rbac/route-matrix-consistency.test.ts` estava vermelho **antes** desta ficha por causa de
duas rotas que entraram nesta mesma branch no PLB-41 sem registro na matriz:
`/gestor/compras/fornecedores` e `/gestor/compras/revisoes`. Elas foram registradas em
`route-matrix.ts` e `role-policy.ts` — é a guarda que o ADM-13 exige.

## Verificação

| Comando | Resultado |
|---|---|
| `check-migration-safety` | verde, 24 migrations |
| `check-sql-dialect` | verde, 24 |
| `npx tsc --noEmit -p tsconfig.app.json` | limpo |
| `npx eslint` arquivos tocados | 0 erros (avisos `max-lines-per-function`, padrão do repo) |
| `npx vitest run tests/lib/order-incidents.test.ts` | 10 passou |
| `npx vitest run tests/lib/rbac/route-matrix-consistency.test.ts` | 5 passou |
| `node scripts/check-route-ref-usage.mjs` | verde, 201 arquivos |

**NÃO VERIFICADO:** a migration não foi aplicada (sem credencial do Supabase nesta sessão); a página
`/gestor/ocorrencias` não foi aberta autenticada; nenhuma ocorrência real percorreu o caminho de atribuição.

## Criterio de aceite

- [x] Ocorrência tem responsável e prazo
- [x] Troca de responsável/prazo fica registrada na trilha
- [x] Ocorrência encerrada não cobra mais prazo
- [x] Gestor vê a fila de atrasadas com horas de atraso e aviso de "sem responsável"
- [x] Prazo sugerido por categoria
- [ ] Aplicar a migration e confirmar na tela

## Estado final

- PRONTO no código; pendente de aplicação da migration.
