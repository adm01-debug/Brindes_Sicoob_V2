# PLC-22 — Lint de SQL das migrations no CI

- Origem: B. Qualidade de código e testes (Planos de melhorias e correções)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: uma migration perigosa (lock longo, DROP) pode chegar ao banco.

## Estado real conferido

IMPLEMENTADO — gate `scripts/check-sql-dialect.mjs` + step no `.github/workflows/ci.yml` +
entrada no registry de `scripts/rules/rules/checkers.mjs`. Substitui o "lint de SQL" genérico do
plano por uma auditoria de **sintaxe do dialeto Postgres**, que é a falha que realmente chega em
produção: arquivo que nem é SQL válido, ou SQL de outro banco colado dentro de uma migration.

## O que falta (auditoria)

Nada.

## Camadas afetadas

- `scripts/check-sql-dialect.mjs` — o gate
- `tests/scripts/check-sql-dialect.test.ts` — 15 testes
- `.github/workflows/ci.yml` — step "Auditar o dialeto do SQL das migrations novas (PLC-22)"
- `scripts/rules/rules/checkers.mjs` — id `sql-dialect`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- CI de toda PR que adiciona migration (modo diff, `git diff --diff-filter=A origin/main...HEAD`)
- `--todos` audita as 755 migrations existentes quando se quer varredura completa

## Dependencias

- Nenhuma. Node puro, zero dependência nova.

## Criterio de aceite

- [x] 5 regras: `tag-de-bloco-desbalanceada`, `comentario-nao-fechado`, `parenteses-desbalanceados`,
      `aspas-nao-fechadas`, `dialeto-errado`
- [x] 755/755 migrations reais auditadas sem achado (prova de ausência de falso positivo)
- [x] 15/15 testes em `tests/scripts/check-sql-dialect.test.ts`
- [x] Prova de mutação: 5 arquivos quebrados de propósito → exit 1 com 4 regras distintas disparando
- [x] Allowlist por linha: `-- sql-dialect-allow: <razao>`

## Estado final

- PRONTO

## Notas de implementacao

Duas armadilhas reais do corpus, ambas verificadas em arquivo de producao:

1. **`END$$;`** — a tag de fechamento fica colada na palavra-chave
   (`supabase/migrations/20260417171441_*.sql:8`). Qualquer regex que exija um caractere
   nao-palavra antes do `$` erra esse caso.
2. **`;$cron$$)`** — a tag de fechamento cola na abertura `$$` do argumento seguinte
   (`supabase/migrations/20261207170000_digest_notificacoes_produtor.sql:160-162`).

Por isso a varredura de tag **nao usa regex**: `tagsDoSql()` e um tokenizador de 20 linhas escrito a
mao. Motivo adicional: com Node 24 / V8 v24.22.2, um lookbehind negativo cujo corpo e uma classe de
**2 ou mais** caracteres falha silenciosamente — `(?<![A-Za-z])\$\$` nao casa `'END$$;'`, enquanto
`(?<![E])\$\$` casa. Bug do engine, nao do padrao. **Nao usar lookbehind de classe neste repo.**

A regra `if-sem-end-if` foi projetada e **descartada**: `IF EXISTS` (DDL, sem `THEN`), `END CASE`,
`END LOOP` e `format($$ … $$)` fazem 10 das 755 migrations reais darem falso positivo. Heuristica por
contagem nao sobrevive a este corpus; a justificativa esta no proprio fonte.

