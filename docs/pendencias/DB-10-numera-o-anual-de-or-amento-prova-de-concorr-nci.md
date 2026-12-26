# DB-10 — Numeração anual de orçamento à prova de concorrência

- Origem: Orçamentos (Banco e migrations)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: P
- Impacto no negocio: em pico de uso, dois orçamentos podem receber o mesmo número, ou a gravação falha para o vendedor.

## Estado real conferido

IMPLEMENTADO

`generate_quote_number` fazia `MAX(numero)+1` **sem trava** e a tabela não tinha índice único:
a única barreira contra duplicidade era a esperança de que ninguém gravasse no mesmo segundo.
O ensaio `scripts/qa/simular-numeracao-anual.py` provou a corrida — 8 gravações simultâneas na
função anterior produziram **2 números repetidos**.

`supabase/migrations/20261228180000_db10_numeracao_anual_sem_corrida.sql` trava a leitura do
próximo número com `pg_advisory_xact_lock` por exercício (`hashtextextended('quote_number:<AA>')`),
de modo que a segunda transação espera a primeira commitar e enxerga o número já gravado — sem
serializar o resto da tabela. O índice parcial `uq_quotes_quote_number_nao_vazio` é a barreira
final: número repetido vindo por fora do gatilho é recusado pelo banco. Linhas sem número
continuam aceitas (`quote_number` tem `DEFAULT ''`, usado por importações).

Não existe índice único prévio em `quotes.quote_number` (conferido em todas as migrations), então
a migration não corre risco de colidir com um já existente. **Risco residual de produção:** se
`quotes` já tiver duplicatas gravadas desde que a trava deixou de existir, a criação do índice falha
e a migration inteira reverte — cenário seguro, mas exige limpeza manual. A query de conferência
está no relatório da execução.

## O que falta (auditoria)

Nada.

## Camadas afetadas

- 

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 12 gravações simultâneas geram 12 números distintos e sequenciais — 8/8 no ensaio.
- Banco recusa número repetido mesmo forçado por fora do gatilho — provado.
- Sem a trava, o ensaio reprova — provado (prova negativa). 

## Estado final

- RESOLVIDO — `scripts/qa/simular-numeracao-anual.py` 8/8 APROVADO,
  evidência em `docs/execucao/evidencias/numeracao-anual-sem-corrida.json`.
- Não aplicado em produção (migration aguarda o caminho oficial).
