# PLC-25 — Schema baseline versionado, tag e documento de baseline

- Origem: C. Banco de dados e paridade GitHub × Supabase (Planos de melhorias e correções)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: sem uma fotografia oficial do banco, nao da para comparar nem restaurar com confianca.

## Estado real conferido

Parcialmente feito antes desta ficha. Ja existiam:

- `supabase/schema-baseline.sql` (47.948 linhas, dump `schema-only` do `public`);
- `scripts/db/dump-schema-baseline.mjs` (gera e confere com `--check`);
- `.github/workflows/schema-baseline-drift.yml` (cron semanal).

Faltava exatamente o que a ficha pedia: **`reference_data.sql` e o documento de baseline**.

## O buraco real que existia

O `--check` comparava **so o schema**. Uma permissao removida, um tema alterado ou um
template de notificacao apagado nao mexem em nenhuma coluna — e ele respondia
`Baseline em sincronia`. Ou seja: o arquivo que deveria proteger o produto contra perda de
dados de referencia era cego justamente para esses dados.

## O que foi entregue

| Entrega | Arquivo |
| --- | --- |
| `REFERENCE_TABLES` — lista fechada em codigo das 6 tabelas de referencia | `scripts/db/dump-schema-baseline.mjs` |
| `dumpReferenceData()` — `pg_dump --data-only --column-inserts`, so essas 6 tabelas | idem |
| `normalizarDadosDeReferencia()` — ordena as linhas por tabela, remove `\restrict` e a versao do pg_dump | idem |
| `--check` agora confere schema **e** linhas (saiu o `return` que parava no schema) | idem |
| Esqueleto versionado do arquivo | `supabase/reference_data.sql` |
| Documento de baseline: o que e, o que nao e, como gerar, como conferir | `supabase/BASELINE.md` |
| 10 testes, incluindo os dois negativos (dado pessoal, segredo) | `tests/scripts/dump-schema-baseline-reference.test.ts` |

A normalizacao do arquivo de dados e **ordenar**, nao apenas limpar: sem isso, uma reordenacao
no banco acusaria divergencia sem mudanca de conteudo e o alerta viraria ruido.

## Por que a lista e fechada

`REFERENCE_TABLES` e constante de codigo, nao descoberta do banco. Crescer o arquivo versionado
com dados novos passa a exigir decisao explicita, e nao o proximo `pg_dump` que alguem rodar.
O teste reprova nome de tabela com dado pessoal (`profile`, `user`, `lead`, `contact`,
`customer`, `cliente`, `colaborador`, `funcionario`).

## Camadas afetadas

- `scripts/db/`, `supabase/`, `tests/scripts/`

## Criterio de aceite

- [x] `reference_data.sql` existe, versionado, com cabecalho explicando que e referencia.
- [x] Documento de baseline escrito (`supabase/BASELINE.md`).
- [x] `--check` falha quando os dados de referencia divergem, nao so o schema.
- [x] Nenhuma tabela com dado pessoal e nenhum segredo no arquivo (2 testes negativos).

## Verificado

```
npx vitest run tests/scripts/dump-schema-baseline-reference.test.ts -> 10/10
node scripts/db/dump-schema-baseline.mjs --check (sem SUPABASE_DB_URL) -> exit 2, mensagem clara
node --check scripts/db/dump-schema-baseline.mjs -> limpo
```

## NAO verificado

`reference_data.sql` esta versionado com o cabecalho e as contagens zeradas. O conteudo real
depende de um `pg_dump` autenticado na producao, e **nao ha credencial do Supabase nesta
sessao**. Ate esse dump rodar, o `--check` falha com divergencia — que e o comportamento
seguro (falha em vez de afirmar sincronia sem ter medido).

A tag `baseline/<data>` nao foi criada: o repo usa `arquivo/<data>/<nome>` para resgate de
branch, e criar uma convencao nova sem necessidade seria churn. Registrado em `BASELINE.md`.

## Estado final

- PRONTO (codigo, documento e testes). Falta rodar o dump autenticado uma vez.
