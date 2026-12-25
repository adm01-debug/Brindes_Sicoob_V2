# FE-193 — Utilitários de infraestrutura planejados sem uso

**Status:** PRONTO
**Prioridade:** P3
**Camada:** frontend (`src/utils`, `src/lib`)

## Auditoria original

"remover ou ligar (ex.: importação de templates e de skins)".

## Varredura

Método: para cada módulo, procurar o nome em `src/` excluindo o próprio arquivo.

| Diretório | Arquivos | Órfãos |
| --- | --- | --- |
| `src/utils` | todos | **0** |
| `src/lib` | todos (exceto `external-db/`) | 2 aparentes |

## Os dois aparentes órfãos: nenhum é órfão nem dívida

### `src/lib/vendor/trim-canvas.ts`

Falso positivo da varredura. Não é importado pelo caminho, e sim por **alias do
Vite**: `vite.config.ts:78` mapeia `'trim-canvas'` para
`./src/lib/vendor/trim-canvas.ts`. É a reimplementação que substituiu o pacote
quebrado, e o consumidor final é `QuoteSignaturePad.tsx:2`
(`react-signature-canvas` → `trim-canvas`). Sem ele, nenhuma assinatura ou recusa
de orçamento é registrada.

### `src/lib/sicoob/kit-physical-fit.ts`

Espelho deliberado, não duplicata esquecida. A própria migration diz "Espelha
`src/lib/sicoob/kit-physical-fit.ts`"
(`20261224150000_sic090_capacidade_fisica_no_orcamento.sql:34`). O código que
roda de verdade é `supabase/functions/sicoob-kit-quote/physical.ts:94`
(`conferirComposicao`), chamado em `index.ts:268`, com cobertura própria em
`tests/edge-functions/kit-quote-capacidade-fisica.test.ts`.

O arquivo em `src/lib` é o lado que a tela do kit builder lê, e o teste dele
(`tests/lib/sicoob/kit-physical-fit.test.ts`, 21 testes) é o que garante que o
fator de empacotamento `0.75` seja igual nos três lugares: tela, lib espelhada e
`physical.ts` (`:18`). Apagá-lo removeria essa trava.

## Importação de templates e skins

Citada na ficha como exemplo. Não há módulo órfão de template ou skin: a
varredura de `src/utils` e `src/lib` não achou nenhum, e as telas de template
existentes estão ligadas (ver ADM-50, DOC-18).

## Verificação

- Varredura por nome em `src/utils` → 0 órfãos.
- Varredura em `src/lib` → 2 aparentes, ambos explicados acima com
  arquivo:linha.
- `npx vitest run tests/lib/sicoob/kit-physical-fit.test.ts` → 21 testes
  passando.

Nenhuma remoção: apagar qualquer um dos dois criaria regressão.
