# PLA-T003 — Rastreabilidade integral com aceite

- Origem: Fase 1 — Governança, ambientes e evidências (Plano de encerramento (100 etapas))
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: M
- Impacto no negocio: não dá para mostrar a um auditor ou cliente o que está pronto e com qual prova.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

preencher evidência, estado e data por etapa e subitem, incluindo as 8 etapas já entregues tecnicamente.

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

## Remédido em 2026-12-26 — primeiro lote do índice de lacunas

O índice vive em `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv`
(686 fichas). Das 308 que estavam em `INDICIO`/`ABERTO`, **61 já estavam
fechadas em `docs/pendencias/_ordem.md`** com código e prova nas próprias
fichas. O índice continuava dizendo "indício", então quem lesse o CSV para
saber o que está pronto via lacuna em coisa entregue.

Preenchidas as 61 com `veredito_20261122 = RESOLVIDO`, `status` coerente e a
evidência apontando para a ficha que fecha o caso. O CSV segue com 686 linhas;
só as colunas `status`, `veredito_20261122` e `evidencia_20261122` mudaram —
conferido comparando linha a linha contra `origin/main`.

Antes/depois do veredito: `RESOLVIDO` 151 → **212**; `INDICIO` 169 → 133;
`ABERTO` 139 → 114.

Resta medir 247 fichas sem veredito real (133 `INDICIO` + 114 `ABERTO`) e 81
`BLOQUEADA_EXTERNA` sem data de revisão. Não é trabalho mecânico: cada uma
exige abrir a ficha e conferir código, banco ou decisão.
