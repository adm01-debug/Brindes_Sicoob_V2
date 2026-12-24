# PLA-T087 — Ciclo financeiro da verba

- Origem: Fase 9 — Logística, campanha e financeiro (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: G
- Impacto no negocio: o gestor não sabe quanto da verba já está comprometido em orçamentos aprovados.

## Estado real conferido

IMPLEMENTADO (mecanismo); pendente apenas de dado real do piloto

Os cinco estados existem e são conciliáveis:

| Estado | Coluna em `pa_budgets` | Como nasce |
| --- | --- | --- |
| planejado | `verba_planejada` | aprovação da competência (`salvar_verba_pa`) |
| reservado | `verba_reservada` | `tipo='reserva'`, `estado='reservado'` |
| comprometido | `verba_comprometida` | `tipo='compromisso'`, `estado='comprometido'` |
| consumido | `verba_consumida` | `tipo='consumo'`, `estado='consumido'` |
| disponível | derivado | `readPaBudgetAmounts()` em `src/lib/sicoob/paBudgetState.ts` |

O livro `pa_budget_entries` e imutavel e o trigger `tg_recalc_pa_budget_states` recalcula os tres
saldos a partir dele a cada insert/update/delete.

Reajuste de verba planejada nao entra nesse livro, e sim em **`pa_budget_adjustments`**
(`20261207390000_sic021_verba_pa_trilha_por_trigger.sql`). A separacao e proposital e esta documentada
na propria migration (linhas 32-35): o livro mede consumo do saldo, e `verba_total` nao e saldo
consumivel — lancar o reajuste la quebraria a reconciliacao de reservado/comprometido/consumido, que
compara o agregado com a soma dos eventos por `estado`. A trilha do ajuste guarda `campo`,
`valor_anterior`, `valor_novo` e `actor_id`, entao a conciliacao do reajuste e feita nessa tabela.

## O que falta (auditoria)

Nada de codigo. O que resta e **fechamento de competencia com dado real**, que so tem o que medir
depois do piloto (PLA-T098/PLA-T099, ambos `BLOQUEADA_EXTERNA`). O mecanismo esta provado e com
catraca no CI, conforme a medicao abaixo.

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

- IMPLEMENTADO — mecanismo completo, coberto pelo check obrigatorio "Verba e aprovacao
  transacionais"; a medicao com dado de producao fica para depois do piloto.

- Medição de 2026-12-02 — **o mecanismo está provado e tem catraca; o que está zerado é dado de
  semente.** Em produção `pa_budgets` tem `verba_reservada = 0.00` e `verba_comprometida = 0.00`
  nas 6 linhas, enquanto `sicoob_orders` agrupado por `pa_budget_estado_do_status(status)` dá
  **reservado R$ 6.200,00** (1 pedido em `waiting_approval`) e **comprometido R$ 35.050,00**
  (4 `confirmed` + 1 `in_production` + 1 `in_transit`). Parece divergência de livro, mas não é:
  - **A base é de construção, não operação.** Os 3 registros de `postos_atendimento` e os 14
    pedidos têm UUID começando em `00000000-…`; são 14 perfis e 14 usuários. O piloto real ainda
    é PLA-T098/PLA-T099, os dois `BLOQUEADA_EXTERNA`.
  - **Os 6 lançamentos de `pa_budget_entries` são uma reconciliação única**, todos
    `tipo='ajuste'`/`estado='consumido'`, todos no mesmo instante, com motivo "Consumo legado do
    pedido assumido pelo livro". A aritmética fecha e diz exatamente o que ela fez:

    ```
    livro:  consumido 45.000,00   comprometido 0,00   reservado 0,00
    real:   consumido  9.950,00 (completed + delivered)
            comprometido 35.050,00 (confirmed + in_production + in_transit)
            reservado     6.200,00 (waiting_approval)

    9.950,00 + 35.050,00 = 45.000,00
    ```

    Ou seja: ela **somou comprometido + consumido dentro de `consumido`** e **não lançou os
    6.200,00 de `waiting_approval`**. Não é "a posição em voo toda virou consumido" — é soma de
    dois estados num, mais um estado não lançado. (Medição cruzada com a outra sessão, que tentou
    derrubar esta conclusão pelo caminho inverso: mapeou todos os status contra
    `pa_budget_estado_do_status` e **nenhum devolve NULL**, então não existe estado para o qual o
    pedido vá sem o livro ter o que lançar; e confirmou **0** registros de `postos_atendimento` e
    **0** de `sicoob_orders` com id fora do padrão de fixture.)
  - **O ciclo completo é assegurado no CI**, em `scripts/qa/simular-verba-lifecycle.py`, que roda
    no job **"Verba e aprovação transacionais"** (`.github/workflows/sicoob-ci.yml:41,65`), um dos
    10 checks obrigatórios. Ele afirma, com Postgres descartável e papéis reais:
    `draft`/`pending` → reservado 0,00; `waiting_approval` → **reservado 100,00** e
    `audit_remaining_budget` 750,00; repetir a posição **não duplica** o evento; `confirmed` →
    reservado 0,00 e **comprometido 100,00**; `completed` → comprometido 0,00 e
    **consumido 250,00**; pedido consumido não aceita troca de valor nem de PA; `pa_budget_entries`
    é imutável; e saldo insuficiente recusa a transição mantendo o status em `draft`.
  - **O caminho direto está fechado**: tentei mover status por `UPDATE` em produção (em transação
    revertida) e os guardas recusaram — `validate_order_status_transition` ("Transição de status
    inválida: de draft para waiting_approval") e `guard_sicoob_approval_status_transition`
    ("A entrada em aprovação exige preparação ou solicitação formal"). Só as RPCs movem a posição,
    e são elas que lançam no livro.
- **Decisão: não escrever migration de backfill.** Seria gravar número de fixture dentro de uma
  migration imutável, numa base que não entrou em operação, contra um mecanismo já coberto por
  check obrigatório. O que sobra do PLA-T087 é o **fechamento de competência com dado real**, e isso
  só tem o que medir depois do piloto (PLA-T098/T099).
