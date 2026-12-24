# SIC-090 — Capacidade física da embalagem do kit

- Origem: 10. Kit-quote (Fluxos Sicoob)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: kit cotado e aprovado pode não caber na caixa.

## Estado real conferido

METADE FEITA — o cálculo existia só no navegador.

- `src/lib/kit-builder/volume-calculator.ts` calcula ocupação com fator de
  empacotamento 0,75 (`calculateVolumeUsagePercent`), e `KitSummary.tsx`
  mostra o erro na tela.
- O servidor não conferia nada: `sicoob_create_kit_quote`
  (`supabase/migrations/20260912200000_sicoob_kit_quote_atomic.sql`) valida
  preço, quantidade e MOQ, e nenhum campo físico. Um kit que não cabia era
  descoberto na separação, com o preço já aprovado.
- Nenhum cliente chamava `create_sicoob_kit_quote` diretamente: o caminho é a
  edge function `sicoob-kit-quote`, que lia o catálogo sem as colunas físicas.

Achado colateral: `transformToKitBox` (`src/hooks/useKitBuilderTransformers.ts`)
monta a caixa a partir de `width_mm/height_mm/length_mm`, que são as dimensões
**externas**, e ignora `internal_*_cm`. A ocupação exibida ao vendedor é
portanto maior que a real — erra para o lado seguro, mas erra.

## O que falta (auditoria)

modelo físico (dimensões e peso), validação no servidor e revisão técnica quando o dado faltar.

## O que foi feito

- `supabase/migrations/20261224150000_sic090_capacidade_fisica_no_orcamento.sql`
  — cinco colunas em `quotes` (`kit_caixa_volume_cm3`, `kit_ocupacao_percent`,
  `kit_peso_total_g`, `kit_conferencia_fisica`, `kit_conferencia_motivo`), CHECK
  limitando a situação a `completo|revisao_tecnica`, índice parcial para achar
  os pendentes, a função pura `sicoob_conferir_caixa_do_kit(jsonb, jsonb)` e a
  RPC `sicoob_registrar_conferencia_fisica_do_kit(uuid, jsonb, jsonb)`, que só
  grava em orçamento `draft`.
- `supabase/functions/sicoob-kit-quote/physical.ts` — leitura do dado físico do
  catálogo e a mesma conta do navegador, no servidor.
- `supabase/functions/sicoob-kit-quote/index.ts` — passa a pedir as colunas
  físicas no select do produto, confere **antes** de cotar (kit que não cabe
  devolve 400 com mensagem de ação) e grava o resultado no orçamento recém-criado.
- `src/lib/sicoob/kit-physical-fit.ts` — regra pura do lado do app, espelhando
  o SQL (mesmo fator 0,75).
- `src/components/quotes/KitPhysicalReviewBanner.tsx` + `QuoteViewPage.tsx` —
  aviso visível no orçamento marcado para revisão técnica, com o motivo.
- `src/hooks/quotes/quoteTypes.ts` — os três campos novos no tipo `Quote`
  (`QuoteService` já usa `select('*')`, então chegam sem mudança de query).

Precedência de dimensão: interna (`internal_*_cm`) quando existir, senão externa.
Vale nos dois lados (SQL e TS), fixado por teste.

## Camadas afetadas

- Banco (`quotes`, função de conferência, RPC)
- Edge function `sicoob-kit-quote`
- App (`src/lib/sicoob`, `QuoteViewPage`)

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`
- Ocupação = volume dos itens ÷ (volume da caixa × 0,75). Acima de 100% o kit
  não cabe; entre 85% e 100% cabe sem folga.
- Kit que não cabe não gera orçamento: a edge function recusa antes de cotar.
- Sem dado físico, o orçamento nasce `revisao_tecnica` e mostra aviso na tela —
  não se presume que cabe.

## Raio de impacto

- 

## Dependencias

- Colunas físicas do catálogo `products`: `internal_*_cm`, `box_*_cm`,
  `box_volume_cm3`, `weight_g`.

## Criterio de aceite

- Kit que não cabe é recusado no servidor, com mensagem que diz o que fazer.
- Ocupação e peso ficam gravados no orçamento quando o dado existe.
- Falta de dado leva a revisão técnica, visível na tela do orçamento.

## Raio de impacto

- `sicoob_create_kit_quote` não foi alterada: a conferência roda antes e grava
  depois, na mesma transação da edge function.
- `guard_quote_governance_write` não bloqueia as colunas novas (a lista de
  campos de governança em `20261222203000_sic056_expiracao_automatica_orcamento.sql`
  não as inclui), então a RPC consegue gravar enquanto o orçamento é rascunho.
- Orçamentos de kit já existentes ficam com `kit_conferencia_fisica` nulo — não
  aparecem como pendentes e não mudam de comportamento.

## Estado final

- PRONTO (código). Migration NÃO aplicada em produção — sem credencial nesta
  sessão; entra pelo workflow aprovado como todas as outras.
- Verificado: `check-typecheck-baseline` 0/0, `check-eslint-baseline` sem
  regressão em 43 arquivos, `check-single-write-path` verde, 33 testes
  (`kit-physical-fit.test.ts` 21 + `kit-quote-capacidade-fisica.test.ts` 12) e a
  suíte de edge functions do kit 26/26.
- NÃO verificado: execução real da edge function contra o catálogo e a RPC no
  banco (depende da migration aplicada).
