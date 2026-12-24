# QA-41 — Lint SQL de migrations e runbook de migrations

- Origem: H. Workflows do GitHub (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: uma migration perigosa (bloqueio de tabela, função insegura) chega ao banco sem revisão automática.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

o lint no CI, as regras (sem `DROP` sem ADR, `CREATE INDEX CONCURRENTLY`, `search_path` em `SECURITY DEFINER`) e o runbook.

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

---

## Fechamento (auditoria 2026-12-24)

### O que já existia (conferido, não presumido)

`scripts/check-migration-immutability.mjs` já bloqueava **editar** migration mesclada, e
`docs/RUNBOOKS/MIGRATIONS.md` já descrevia criar, registrar na allowlist e testar. Ou seja, a
metade "processo" da ficha estava pronta.

### O que faltava de verdade

Ninguém olhava o **conteúdo** da migration nova. Uma `DROP TABLE` sem decisão registrada, um
`CREATE INDEX` travando tabela cheia ou uma `SECURITY DEFINER` sem `search_path` atravessavam
o CI sem uma linha de aviso — exatamente o "chega ao banco sem revisão automática" da ficha.

### O que foi implementado

| Peça | Arquivo |
| --- | --- |
| Lint de conteúdo | `scripts/check-migration-safety.mjs` — `analisarMigration` exportada |
| Teste | `tests/scripts/check-migration-safety.test.ts` — 12 casos |
| Gate no CI | novo step "Auditar o conteudo das migrations novas (QA-41)" em `.github/workflows/ci.yml` |
| Catálogo | `scripts/rules/rules/checkers.mjs` → `migration-segura` (severidade alta) |
| Runbook | `docs/RUNBOOKS/MIGRATIONS.md` → seção "1b. O que o CI recusa em migration nova" |

### As quatro regras

| Regra | Dispara em | Como se passa |
| --- | --- | --- |
| `drop-sem-adr` | `DROP TABLE`/`DROP COLUMN`/`TRUNCATE` sem `-- ADR:` | citar a ADR no arquivo |
| `index-sem-concurrently` | `CREATE INDEX` comum em tabela **que já existia** | `CONCURRENTLY` ou allowlist com razão |
| `security-definer-sem-search-path` | função `SECURITY DEFINER` sem `SET search_path` | acrescentar `search_path` + checagem no corpo |
| `alter-column-type` | `ALTER COLUMN ... TYPE` sem `USING` em tabela existente | acrescentar `USING` |

**Escopo deliberado:** só migrations **novas** (`git diff --diff-filter=A` contra `origin/main`).
As 755 antigas já rodaram; repoensá-las produziria centenas de achados que ninguém ia corrigir e
o gate viraria ruído que se aprende a ignorar.

**Sem falso positivo na prática:** a primeira execução auditou a migration da própria PR
(`20261224120000_plb49_canal_de_suporte_com_protocolo.sql`) e voltou limpa.

### Verificação executada

- `npx vitest run tests/scripts/` → **647/647** em 56 arquivos (inclui os 12 novos)
- `node scripts/check-migration-safety.mjs` → exit 0, "1 migration(s) nova(s) auditada(s), nenhum achado"
- `actionlint .github/workflows/ci.yml` → OK
- `npx tsc --noEmit -p tsconfig.app.json` → exit 0
- `npx eslint tests/scripts/check-migration-safety.test.ts` → exit 0

### O que NÃO foi verificado

O gate nunca rodou no GitHub Actions — só localmente. A primeira execução real é no PR que
trouxer a próxima migration nova.

### Correção feita durante o trabalho

A primeira versão rodava o CLI no import (`process.exit` no topo), o que derrubava o vitest com
`process.exit unexpectedly called with "0"`. O bloco passou para trás de
`if (import.meta.url === file://${process.argv[1]})`, mesmo padrão de `scripts/ci/falha-rotina.mjs`.
