# SIC-132 — Importação assistida de distribuição

- Origem: 14. Logística/entrega (Fluxos Sicoob)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: distribuir 600 kits por dezenas de PAs vira trabalho manual.

## Estado real conferido

A distribuicao por destino (PLB-23) ja existia ponta a ponta: tabela
`sicoob_order_item_destinations`, funcoes `distribute_sicoob_order_items` e
`sicoob_order_distribution_editable_status`
(`supabase/migrations/20261211130000_plb23_*.sql`), servico
`src/services/sicoob/orderDistributionService.ts`, hook
`src/hooks/sicoob/useOrderItemDistribution.ts` e a tela
`OrderDestinationDistributionCard.tsx`. Importar planilha, porem, era um unico
botao: lia o CSV e, no melhor caso, mostrava um toast com o que falhou. Nao
havia modelo, nao havia XLSX e nao havia chance de revisar antes de gravar.

## O que foi entregue

1. **Modelo da planilha** — `distributionTemplateRows()` gera o cabecalho
   `codigo_pa; produto; quantidade; data_necessaria; restricoes` e uma linha de
   exemplo com o primeiro produto real do pedido. O botao "Baixar modelo" baixa
   em XLSX usando a biblioteca ja instalada (`@e965/xlsx`, importada sob
   demanda): nenhuma dependencia nova.
2. **Leitura de CSV, TXT e XLSX** — `lerArquivo()` detecta a extensao. Para
   XLSX converte a primeira aba com `sheet_to_csv({ FS: ';' })` e reusa o mesmo
   parser `parseDistributionCsv`, entao o formato de entrada e identico nos tres
   casos e nao existe segundo caminho de leitura.
3. **Previa com veredito por linha** — `previewDistributionImport()` em
   `src/lib/sicoob/orderDistribution.ts` avalia cada linha contra o estado real
   do pedido: PA existente e ativo na cooperativa (codigo normalizado para
   maiusculas e sem espacos), data necessaria nao pode estar no passado e o item
   precisa pertencer ao pedido. Cada linha sai com `status` e `problemas`,
   numerada como na planilha (`linha + 2`, descontando o cabecalho).
4. **Conferencia de saldo** — as linhas validas somam por item e sao comparadas
   com `quantity - distributed`. Item que estourar aparece como excedente e
   `temExcesso` bloqueia a importacao, para nao gerar distribuicao maior que o
   pedido.
5. **Aplicacao controlada** — `previewToDestinations()` so converte linhas com
   `status === 'ok'` e `pa_id` resolvido. As linhas aprovadas entram como
   rascunho editavel na tela (o usuario ainda revisa e clica em "Salvar
   distribuicao"), entao a escrita no banco continua pelo caminho unico do
   `distribute_sicoob_order_items`.
6. **Montagem do payload fora do componente** — `rowsToDestinationPayload()`
   centraliza o descarte de rascunho abandonado (sem PA, sem item ou quantidade
   zero) e o congelamento do endereco do PA em `address_snapshot`.

## Camadas afetadas

- `src/lib/sicoob/orderDistribution.ts` — `previewDistributionImport`,
  `previewToDestinations`, `rowsToDestinationPayload`, `distributionTemplateRows`.
- `src/components/sicoob/orders/DistributionImportPanel.tsx` — painel novo
  (modelo, upload, previa, tabela por linha, resumo de saldo).
- `src/components/sicoob/orders/OrderDestinationDistributionCard.tsx` — caixa de
  texto livre antiga substituida pelo painel; `applyPreview` alimenta o mesmo
  estado de linhas editaveis.
- `tests/lib/sicoob/order-distribution-preview.test.ts` — 17 testes.

## Regras de negocio

- Linha com erro nunca consome saldo: o total so soma linhas aprovadas.
- Linha com erro nunca vira destino: nao se grava PA vazio nem quantidade
  inventada.
- Item acima do saldo bloqueia a importacao inteira, nao apenas a linha.
- Codigo do PA e comparado sem caixa e sem espaco — "pa001" e "PA001 " acham o
  mesmo PA.
- Data necessaria igual a hoje e aceita; passada e recusada.

## Raio de impacto

- Nenhum DDL novo: a tabela e as funcoes de gravacao ja existiam.
- O formato aceito continua o mesmo do parser antigo, entao planilhas ja usadas
  pelo time seguem funcionando.
- Edicao das linhas importadas passa pelo mesmo botao "Salvar distribuicao" e
  pela mesma validacao de servidor.

## Dependencias

- PLB-23 (distribuicao por destino) — ja em producao.
- `@e965/xlsx` e `papaparse` — ja instalados no projeto.

## Criterio de aceite

- [x] Modelo da planilha baixavel com o cabecalho e um exemplo real.
- [x] Upload aceita CSV, TXT e XLSX.
- [x] Previa mostra cada linha com o motivo da reprovacao.
- [x] Importacao bloqueada quando a soma estoura o pedido.
- [x] Aplicar importa apenas linhas validas; nada e gravado sem o clique em
      "Salvar distribuicao".
- [x] 17 testes cobrindo PA, data, saldo, estado ja aplicado, erros do parser,
      numeracao de linha e montagem do payload.
- [x] `check-typecheck-baseline`, `check-single-write-path` e ESLint verdes.

## Estado final

- PRONTO (codigo e testes). NAO VERIFICADO em tela real: este ambiente nao tem
  credencial de Supabase nem sessao autenticada, entao o painel foi validado por
  typecheck, lint e testes unitarios, nao por execucao manual.
