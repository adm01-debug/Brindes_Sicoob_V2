# CI-01 — Pre-commit reformata `src/` e bloqueia qualquer commit

- Origem: Auditoria de remocoes da era dos agentes (18/12/2026)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: P
- Impacto no negocio: nenhum agente conseguia commitar alteracao em `src/` pelo caminho normal. Isso
  explica por que tanto trabalho de agente ficou so em branch ou foi empurrado por caminho alternativo —
  a causa dos descartes que esta auditoria vem recuperando.

## Estado real conferido (18/12/2026)

`package.json` rodava `prettier --write` em todo arquivo `src/**/*.{ts,tsx}` staged, antes do
`eslint --fix --max-warnings=0`. Medido na `origin/main` 88b3640ea:

- `npx prettier --check "src/**/*.{ts,tsx}"` reprova **1885 arquivos**. O `.prettierrc` pede
  `singleQuote: true` e `printWidth: 100`; o codigo inteiro usa aspas duplas e JSX denso de 300+
  caracteres por linha. O prettier nunca foi aplicado a este repo.
- O estilo denso nao e descuido: e o que mantem as funcoes dentro de
  `max-lines-per-function: ['warn', { max: 50 }]` (`eslint.config.js:120`). Ao expandir as linhas, o
  prettier estoura esse limite e o `--max-warnings=0` reprova — em funcoes que o autor do commit nao
  escreveu.
- Reproducao: `npx eslint src/pages/QuoteViewPage.tsx` passa limpo; depois de
  `prettier --write` no mesmo arquivo, 4 funcoes preexistentes viram warning
  (`QuoteAuditSheet`, `QuotePrimaryActions`, `QuoteHeader`, `QuoteContent`) e o commit e revertido pelo
  lint-staged. Prettier mudaria **855 linhas** de um arquivo em que o commit mexe em 2.
- **Nenhum workflow de CI roda prettier** (`grep -rn prettier .github/workflows/` nao retorna nada). O
  passo nao replicava o CI; so criava churn.

## O que foi feito

Removido o `prettier --write` do alvo `src/**/*.{ts,tsx}` do `lint-staged`. Fica o
`eslint --fix --max-warnings=0`, que e o passo que de fato espelha o gate de CI
(`npm run lint:baseline`). O prettier continua valendo para `src/**/*.css`, onde nao ha conflito de
estilo.

## O que falta (decisao do dono)

Formatar os 1885 arquivos com prettier e religar o passo seria um diff de dezenas de milhares de linhas,
que conflita com toda PR aberta e quebra o `blame`. **Nao e decisao de agente.** Se o dono quiser
padronizar, o caminho e: (1) PR unica so de formatacao, com a fila de PRs vazia; (2) `.git-blame-ignore-revs`
com o commit da formatacao; (3) religar o passo no `lint-staged` na mesma PR; (4) ajustar
`max-lines-per-function` ou dividir as funcoes que o prettier expande.

## Criterio de aceite

- [x] `git commit` de alteracao em `src/**/*.tsx` passa sem churn e sem `--no-verify`.
- [x] `eslint --fix --max-warnings=0` continua rodando no pre-commit.
- [x] Nenhum arquivo de codigo reformatado nesta PR.

## Estado final

- RESOLVIDO em 18/12/2026. Causa raiz dos commits travados, corrigida com 1 linha.
