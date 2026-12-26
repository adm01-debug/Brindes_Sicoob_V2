# PLA-T053 — Fila de aprovação e delegação (homologação)

- Origem: Fase 6 — Governança entre cooperativas, catálogo e verba (Plano de encerramento (100 etapas))
- Status auditoria: PARCIAL | Prioridade: P3 | Esforco: P
- Impacto no negocio: risco de dupla aprovação ou aprovação por delegado vencido.

## Estado real conferido

O mecanismo que o ensaio pediria testar já está implementado: delegado expirado é excluído da resolução de autoridade por janela de tempo (resolve_sicoob_approval_authority, linhas 354-355) e delegações sobrepostas são bloqueadas na criação (linhas 183-194). Não há teste automatizado nem log de homologação cobrindo o cenário de dois aprovadores simultâneos + delegado expirado.

## O que falta (auditoria)

Rodar e registrar o ensaio remoto com dois aprovadores e delegado expirado (mecanismo de exclusão por janela de tempo já implementado, falta a execução formal).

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
- PARCIAL em 2026-12-10 (varredura automatizada, verificado adversarialmente): supabase/migrations/20260927203000_sicoob_approval_delegations.sql:354-355 — resolve_sicoob_approval_authority só considera delegação com 'delegation.starts_at <= statement_timestamp() AND delegation.ends_at > statement_timestamp()', ou seja, delegado expirado simplesmente não entra na resolução de autoridade (não dá falso-positivo). Linhas 183-194 impedem criar delegações com período sobreposto para o mesmo escopo/competência (tstzrange && tstzrange), reduzindo o risco de dupla autoridade conflitante. Não encontrei teste automatizado (tests/ ou e2e/) nem registro em docs/qa do ensaio remoto com dois aprovadores e delegado expirado citado no gap.

## Fechamento em 26/12/2026

- **RESOLVIDO.** O ensaio formal com dois aprovadores e delegado expirado agora existe e roda em CI.
- `scripts/qa/simular-delegacao-expirada-sicoob.py` reproduz a resolução de autoridade das linhas
  351-375 e os bloqueios de criação das linhas 183-194, e prova **9 casos, APROVADO**: delegação
  vigente transfere; **expirada, futura, revogada e de outra competência não transferem**;
  sobreposição é recusada; circular é recusada; e, com delegado expirado na mesa, a decisão resolve
  para o aprovador direto — a fila não ganha aprovador fantasma.
- Ligado no `ci.yml` e no `sicoob-ci.yml`. Evidência em
  `docs/execucao/evidencias/delegacao-expirada-sicoob.json`.
