# PLB-09 — Frete por destino (tabela fixa)

- Origem: Personalização, custo e prazo (Plano original, benchmark e backlog)
- Status auditoria: PARCIAL (era STUB/MOCK) | Prioridade: P1 | Esforco: M
- Impacto no negocio: o valor aprovado pode estourar a verba quando o frete real chegar.

## Estado real conferido (18/12/2026)

A ficha dizia `NAO IMPLEMENTADO`. Medido no código, **a maior parte já existe** — construída por
outro agente e nunca registrada aqui:

| Peça | Onde | Ligada ao produto? |
| --- | --- | --- |
| Tabela de frete configurável | `supabase/migrations/20261209280000_plb09_seed_tabela_frete_configuravel.sql` (`system_settings.freight_table`) | sim |
| Leitura da tabela pelo cooperado (RLS) | `supabase/migrations/20261209290000_plb09_freight_table_leitura_cooperado.sql` | sim |
| Editor da tabela no admin | `src/components/admin/FreightTableEditor.tsx`, montado em `src/pages/admin/AdminUsuariosPage.tsx:235` (só `isAdmin`) | sim |
| Hook de leitura | `src/hooks/useFreightTable.ts` | sim |
| Cálculo por peso/UF/tarifa | `src/lib/freight-estimate.ts`, `src/lib/carriers-for-destination.ts` | sim |
| Estimador por destino (UF) | `src/components/kit-builder/FreightEstimator.tsx`, montado em `KitSummary.tsx:83` e `KitBuilderPage.tsx:702` | sim, **mas só exibe** |
| Frete manual somado ao total | `src/hooks/quotes/quoteHelpers.ts:98-99` (`quoteShippingCost` → `total = subtotal - desconto + frete`) | sim |

### Defeito corrigido nesta sessão

`calculateQuoteTotals` somava o frete FOB ao `total`, mas o painel do vendedor passava
`shippingCost={0}` ao `QuoteSummary` (`QuoteBuilderSummaryColumn.tsx`, linha do `SummaryActions`).
Como `QuoteSummary.tsx:89` só desenha a linha de frete quando `shippingCost > 0`, o vendedor via
**"Subtotal − Desconto = Total" que não fechava** sempre que o frete era FOB com valor.

Corrigido:
- `quoteShippingCost` exportado em `src/hooks/quotes/quoteHelpers.ts` — fonte única do frete cobrado
  (só `fob` e `fob_pre` cobram à parte).
- `src/pages/QuoteBuilderPage.tsx` passa `shippingCost={quoteShippingCost({...})}` à coluna de resumo.
- `QuoteBuilderSummaryColumn.tsx` repassa esse valor e **desconta o frete do subtotal de fallback**,
  para o resumo fechar mesmo sem `realSubtotal`.
- Catraca em `tests/components/QuoteBuilderSummaryColumn.frete.test.tsx` (8 casos): reprova se o
  `shippingCost={0}` voltar ou se a página deixar de usar o helper. Provada nos dois sentidos —
  revertendo o fix, 2 testes falham.

## Elo estimador → orçamento (22/12/2026)

Fechado em `copilot/fix-plb09-frete-estimador-para-orcamento`:

- `FreightEstimator` ganhou `onCotacao?: (quote: FreightQuote | null) => void` e o helper exportado
  `cotacaoParaOrcamento` — só repassa tarifa real do espelho ou estimativa com destino informado;
  a referência SP sem destino não vira frete no orçamento. Botão **"Usar R$ X no orçamento"** +
  efeito que emite a cotação escolhida; aviso "Informe o destino…" quando falta destino.
- `KitSummary` repassa `freightUf`/`onFreightUfChange`/`onFreightQuoteChange` ao estimador; a UF fica
  no `KitBuilderPage` porque o passo "Resumo" é recriado a cada render (o estado interno do estimador
  se perderia). `handleFreightQuoteChange` compara os campos e devolve o estado anterior quando nada
  mudou, evitando re-render em loop.
- `handleAddToQuote(kitState, kitQuantity, freightQuote)` navega para
  `/orcamentos/<id>?frete=<total>&freteUf=<uf>` via `freightQuerySuffix`.
- `parseQuoteFreightParams` em `useQuoteInitialization.ts` lê `frete`/`freteUf` (aceita vírgula,
  recusa ≤ 0, > R$ 1 milhão, não numérico e UF malformada), aplica `setShippingType("fob")` +
  `setShippingCost` em orçamento novo e limpa só os parâmetros do frete da URL (preserva os do BI).
- Testes: `tests/hooks/useQuoteInitialization.freight.test.ts`,
  `tests/lib/freight-quote-to-budget.test.ts`, `tests/pages/kit-builder/useKitBuilderQuote.test.ts`
  (15 verdes nesta rodada).

## O que falta

1. **Cotação por CEP** — hoje o cálculo é por UF e faixa de peso (`freight-estimate.ts`), não por CEP
   de destino. Depende de contratar/ligar uma API de cotação (decisão do dono: custo).
2. ~~A edge `sicoob-kit-quote` não recebe o frete no payload~~ — **resolvido**: o frete agora nasce dentro
   do orçamento. `create_sicoob_kit_quote` grava `shipping_type = 'fob'` e `shipping_cost` na própria
   criação atômica (migration `20261228140000_plb09_frete_na_criacao_atomica_do_kit.sql`), recusa valor
   absurdo e UF malformada **antes** de escrever qualquer linha, e soma o frete ao `total`. A edge valida e
   repassa `frete`/`freteUf`; `kitQuoteRequest.ts` monta o payload. A repetição idempotente devolve o frete
   **gravado**, não o do segundo pedido. Ensaio `scripts/qa/simular-frete-na-criacao-do-kit.py`: 12/12.
   O `?frete=` da URL continua aceito de propósito — é o caminho antigo, não código morto.
3. ~~O editor da tabela está dentro de "Usuários"~~ — **resolvido**: rota própria `/admin/frete`
   (`src/pages/admin/AdminFretePage.tsx`, registrada em `src/routes/config/admin.ts`), com link de volta e
   preservando o gate `isAdmin` que existia na aba. O editor continua montado na aba antiga para não quebrar
   link salvo.

## Camadas afetadas

- Front: `QuoteBuilderPage`, `QuoteBuilderSummaryColumn`, `QuoteSummary`, `FreightEstimator`, `FreightTableEditor`
- Hooks/lib: `quoteHelpers`, `useFreightTable`, `freight-estimate`, `carriers-for-destination`
- Banco: `system_settings.freight_table` (+ RLS de leitura do cooperado)

## Regras de negocio

- Só `fob` e `fob_pre` cobram frete à parte; `cif` tem frete embutido no preço — ver
  `docs/agentes/regras-dominio.md`.
- O número mostrado no resumo tem de ser **exatamente** o que entrou no total.

## Criterio de aceite

- [x] O frete somado ao total aparece no resumo do vendedor, com o mesmo valor.
- [x] CIF não exibe linha de frete.
- [x] A estimativa do montador de kit preenche o campo de frete do orçamento.
- [x] Editor da tabela de frete em rota própria, fora de "Usuários".
- [ ] Cotação por CEP.

## Estado final

- PARCIAL — exibição, soma, elo estimador→orçamento e rota própria do editor fechados.
  **Cotação por CEP segue aberta** porque depende de API paga (decisão de custo do dono), e a edge
  `sicoob-kit-quote` ainda não recebe o frete no payload.

### Verificação desta rodada

- `tsc --noEmit -p tsconfig.app.json` sem saída; `eslint` em `AdminFretePage.tsx` e `routes/config/admin.ts`
  → 0 erros.
- `npx vitest run tests/admin/admin-route-contract.test.ts tests/routes/app-router-parity.test.tsx` → **15/15**.
- **NÃO VERIFICADO**: a tela em navegador. Sem sessão `isAdmin` nesta sessão, o render real não foi exercitado.
