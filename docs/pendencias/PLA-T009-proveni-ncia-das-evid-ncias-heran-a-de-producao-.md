# PLA-T009 — Proveniência das evidências (herança de `producao_verificada`)

- Origem: Fase 1 — Governança, ambientes e evidências (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: P
- Impacto no negocio: nenhum — já corrigido.

## Estado real conferido

`scripts/qa/evidencia.py` (criado pela PR #598, commit `4af6b4b28`) implementa as 3 regras exatas
que este ticket pede: (1) nada herdado para a raiz — `producao_verificada`/`projeto_canonico`/
`postgres_remoto`/`aplicacao_remota` do arquivo anterior nunca voltam sem a execução de hoje tê-los
provado; (2) toda gravação estampa `sha` (`git rev-parse HEAD`), `data` (UTC) e `origem`; (3) a
afirmação anterior é preservada em `verificacao_anterior`, datada, nunca apagada.
`scripts/qa/test_evidencia.py` tem 9 testes cobrindo as 3 regras — roda `python3 -m pytest
scripts/qa/test_evidencia.py`, 9/9 passam.

21 dos 41 simuladores de `scripts/qa/` (todos os que persistem arquivo de evidência com
`producao_verificada`) já chamam `evidencia.gravar()`. Confirmado por `grep -rln producao_verificada`
em todo o repositório: só aparece em `evidencia.py`/`test_evidencia.py`, nos 21 simuladores que usam o
módulo, e em `docs/historico/scripts-revisao/simular-pendencias-2026-09-12.py` (script histórico datado, grava sempre
`False`, sem risco de herança). Os outros 19 simuladores não escrevem arquivo de evidência persistente
(só imprimem JSON no stdout) — não são afetados pelo defeito que este ticket descreve.

## O que falta (auditoria)

nada.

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
- FECHADO/RESOLVIDO em 2026-12-10: já implementado pela PR #598 (commit `4af6b4b28`), muito antes
  desta auditoria — doc nunca foi atualizado. `scripts/qa/evidencia.py` + 9 testes em
  `test_evidencia.py` cobrem as 3 regras do ticket; 21/41 simuladores (os que persistem evidência
  com `producao_verificada`) já usam o módulo; os outros 19 não têm o problema (não persistem
  arquivo).
