# DOC-29 — Funções de rotina declaradas como "pg_cron" sem agendamento

- Origem: Tema D — Rotinas agendadas (memórias .lovable, manifesto e documentos) (Documentação funcional)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: P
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
