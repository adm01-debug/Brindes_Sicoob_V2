# DOC-57 — Testes de contrato (Pact) com o n8n

- Origem: Tema H — Demais documentos (order-workflow, SICOOB_TESTING, SCOPE, testing, locale, guias) (Documentação funcional)
- Status auditoria: PRONTO (duplicata de QA-23) | Prioridade: P3 | Esforco: M
- Impacto no negocio: uma mudança no n8n pode quebrar a sincronização de orçamentos sem aviso.

## Estado real conferido

**Duplicata de QA-23.** Mesmo plano (`docs/testing/CONTRACT_TESTS_PACT.md`), mesma decisão,
mesma entrega. Esta ficha existia com outro nome porque a auditoria abriu o tema H (documentos)
e o tema C (testes) separadamente, e o mesmo plano aparece nos dois.

## O que falta (auditoria)

Nada. A decisão foi tomada em QA-23 e esta registrada em `docs/testing/CONTRACT_TESTS_PACT.md`.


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

## Fechamento

Reaproveita integralmente o entregavel de QA-23 — nao ha trabalho novo a fazer aqui.

| Entrega | Arquivo |
| --- | --- |
| Contrato fixo do envelope (`event`, `timestamp`, `data`) e dos 6 cabecalhos publicos | `tests/contracts/webhookEntregaPublica.test.ts` |
| Decisao registrada, com comparacao Pact x contrato fixo | `docs/testing/CONTRACT_TESTS_PACT.md` |
| Modos do dispatcher | `tests/contracts/webhookDispatcherModes.test.ts` |

### Por que nao Pact

O consumidor e um workflow n8n: nao roda teste, nao gera `pact.json` e nao publica em broker.
Pact com um unico lado e um `.json` decorado com infraestrutura. O contrato fixo entrega o que o
negocio precisa — mudar o formato de entrega quebra o teste — sem dependencia nova.

### Evidencia

- `npx vitest run tests/contracts/` -> 18/18 em 2 arquivos (medido em QA-23).
- Prova por mutacao em QA-23: `data:` -> `payload:` em `dispatch-policy.ts` quebra 2 de 7 testes.

Ver QA-23 para o detalhe completo e para o que NAO foi verificado (nenhum workflow n8n real foi
executado contra o contrato).

## Estado final

- PRONTO (entregue via QA-23)
