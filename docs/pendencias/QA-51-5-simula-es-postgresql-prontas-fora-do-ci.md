# QA-51 — Simulações PostgreSQL órfãs fora do CI

- Origem: J. Scripts de QA e revisão (Testes, CI e infraestrutura)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: nenhum para os 6 originais; achei **4 outros** órfãos fora do escopo desta ficha
  (abaixo), não investigados — podem ser legado morto ou um QA-51-bis.

## Estado real conferido (09/12/2026)

IMPLEMENTADO para os originais. `.github/workflows/sicoob-ci.yml` (job `transacoes`) tem o comentário
"Simuladores que existiam no repositório mas nunca eram executados (QA-51)" seguido de 6 scripts:
`simular-aprovacao-desconto-atomica.py`, `simular-convites-sicoob.py`,
`simular-destinatarios-aprovacao-singular.py`, `simular-identidade-itens-orcamento.py`,
`simular-notificacao-decisao-singular.py`, `simular-salvamento-orcamento-atomico.py`.

Varredura de `scripts/qa/simular-*.py` contra todos os `.github/workflows/*.yml` (09/12/2026) achou
**4 órfãos não relacionados a esta ficha**: `simular-cadastro-centrais.py`,
`simular-taxonomia-marketing.py`, `simular-verba-e-sla-sicoob.py`, `simular-verba-legada.py`. Não
investiguei se são legado morto (ex.: `verba-legada` sugere superado por `simular-verba-atomica.py`/
`simular-verba-lifecycle.py`, que já rodam) ou provas reais esquecidas — fica para outra ficha.

## O que falta (auditoria)

nada para os 6 originais; os 4 novos órfãos (acima) precisam de triagem própria.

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
- FECHADO em 09/12/2026 para os 6 originais; 4 novos órfãos achados e descritos acima, sem ficha própria
  ainda.
