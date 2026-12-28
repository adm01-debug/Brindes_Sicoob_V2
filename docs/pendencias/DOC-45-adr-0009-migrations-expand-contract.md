# DOC-45 — ADR 0009: migrations "expand & contract"

- Origem: Tema F — Segurança e governança (SECURITY*, secrets, branch protection, runbooks, ADRs, docs/security) (Documentação funcional)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: M
- Impacto no negocio: risco de quebra em produção numa mudança de schema.

## Estado real conferido

A ADR existia (`docs/adr/0009-expand-contract-migrations.md`) mas ficou em
**Proposta** desde que foi escrita: decisão sem dono é decisão que ninguém segue.
E não havia gate — nada impedia um `ALTER TABLE ... RENAME COLUMN` numa migration
nova.

## Entrega

| Metade | Onde |
| --- | --- |
| ADR aceita, com a forma de imposição registrada | `docs/adr/0009-expand-contract-migrations.md` — status `Aceita (24/12/2026 — DOC-45)` |
| Gate `rename-sem-expand` | `scripts/check-migration-safety.mjs` (regra já registrada no `checkers.mjs` via `migration-segura`) |
| 5 testes da regra | `tests/scripts/check-migration-safety.test.ts` |

Por que entrou no `check-migration-safety` em vez de virar script novo: é o mesmo
escopo (conteúdo da migration nova), mesmo gate, mesmo CI, mesmo allowlist por
linha. Script separado duplicaria a leitura do diff contra `origin/main`.

A regra ignora `RENAME` em tabela **criada no mesmo arquivo** — não há código
antigo lendo o nome anterior. E não confunde a palavra dentro de comentário nem de
`SELECT`.

## Limite conhecido

A fase 1 (coluna nova + trigger) continua voluntária: nenhum gate sabe se o deploy
da aplicação já lê a coluna nova quando a antiga é removida. O revisor confere no
PR. Dito na própria ADR, não escondido na ficha.

## Verificado

```
npx vitest run tests/scripts/check-migration-safety.test.ts -> 17/17
node scripts/check-migration-safety.mjs                     -> 1 migration nova, nenhum achado
node --check scripts/check-migration-safety.mjs             -> sintaxe ok
```

**NÃO VERIFICADO:** nenhuma migration real desde 24/12 tem `RENAME` para provar o
gate em produção — as 4 migrations históricas com a palavra são anteriores à regra
e não passam por ela por desenho (`--diff-filter=A` contra `origin/main`).

## Estado final

- PRONTO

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
