# DOC-29 — Funções de rotina declaradas como "pg_cron" sem agendamento

- Origem: Tema D — Rotinas agendadas (memórias .lovable, manifesto e documentos) (Documentação funcional)
- Status auditoria: BLOQUEADA_DECISAO | Prioridade: P2 | Esforco: P
- Impacto no negocio: baixo — mesmo gap de EDG-41, já resolvido no código; resta aplicar 1 migration e
  decidir EDG-55 para `error-monitor`.

## Estado real conferido (09/12/2026)

Duplicata exata de EDG-41 (mesmos 9 casos do levantamento G-02) — ver aquele doc para a tabela completa
de migrations. Todas têm `cron.schedule` + `net.http_post` + `x-sicoob-internal-secret` do Vault.

## O que falta (auditoria)

ver EDG-41.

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
- PARCIAL em 09/12/2026: resolvido junto com EDG-41, ver aquele doc.
- **BLOQUEADA_DECISAO** em 17/12/2026 (por EDG-55).
- O gap de agendamento fechou junto com o EDG-41: as 9 rotinas do levantamento estao em `cron.job` com
  `active=t` e `cron.job_run_details` sem nenhuma falha nas ultimas 48 h.
- O que resta e a publicacao da edge `error-monitor`, que devolve **404** porque o plano estourou o teto de
  vagas de Edge Function. E a mesma decisao registrada em EDG-55 (despublicar + republicar), nao codigo.
- 26/12/2026 (EDG-43): a publicação de `error-monitor` deixa de ser necessária; a migration `20261226134300`
  (pendente de aplicação) roda o monitor em SQL.
