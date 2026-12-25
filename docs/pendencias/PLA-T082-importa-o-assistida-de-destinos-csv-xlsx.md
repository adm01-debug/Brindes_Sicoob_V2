# PLA-T082 — Importação assistida de destinos (CSV/XLSX)

- Origem: Fase 9 — Logística, campanha e financeiro (Plano de encerramento (100 etapas))
- Status auditoria: NAO_INICIADA | Prioridade: P2 | Esforco: M
- Impacto no negocio: distribuição para muitos PAs exige digitação manual, com risco de erro.

## Estado real conferido

JÁ ENTREGUE pela SIC-132, com um furo corrigido aqui.

- Template, upload e prévia: `src/components/sicoob/orders/DistributionImportPanel.tsx`
  (download do modelo por `distributionTemplateRows`, leitura de CSV com `papaparse` e de
  XLSX com `@e965/xlsx`).
- Validação por linha: `avaliarLinha` em `src/lib/sicoob/orderDistribution.ts` reprova PA
  inexistente/inativo, data necessária já vencida e item que não pertence ao pedido; cada
  reprovação vira mensagem na linha e nenhuma linha é descartada em silêncio.
- Saldo por item: `previewDistributionImport` soma só as linhas aprovadas, compara com o já
  distribuído e liga `temExcesso`, que desabilita o botão "Importar".
- Confirmação atômica: `distribute_sicoob_order_items` grava tudo em uma única RPC transacional
  (via `src/services/sicoob/orderDistributionService.ts`), validando PA ativo, endereço completo
  e excesso de distribuição no banco — não na tela.
- Montagem: `OrderDestinationDistributionCard.tsx` renderiza o painel quando há saldo e aplica
  a prévia nas linhas editáveis.

## Furo encontrado e corrigido

A prévia era calculada uma única vez, no momento em que a planilha era lida, e `agora` ficava
implícito na hora do clique em "Analisar". Se a tela ficasse aberta e outro usuário distribuísse
o mesmo item (ou a data necessária vencesse na virada do dia), o botão continuava habilitado com
números velhos e a RPC recusava depois, com mensagem crua.

- `DistributionImportPanel.tsx` — `aplicar` reavalia a prévia com `new Date()` antes de aplicar,
  compara o veredito linha a linha (`linhasDivergentes`) e, se algo mudou, mostra a prévia nova
  com o motivo em vez de aplicar.
- O painel passa a avisar que `distribute_sicoob_order_items` substitui a distribuição inteira:
  destinos que não estiverem na planilha são removidos.

## Criterio de aceite

- [x] Modelo da planilha baixável — `distributionTemplateRows`.
- [x] Prévia linha a linha com status e motivo — `PreviewRowBadge`/`PreviewTable`.
- [x] Importação bloqueada quando alguma linha excede o saldo — `temExcesso`.
- [x] Gravação atômica, validada no banco — `distribute_sicoob_order_items`.
- [x] Prévia revalidada no momento da importação.

## Verificação

- `npx tsc --noEmit -p tsconfig.app.json` — limpo.
- `npx eslint src/components/sicoob/orders/DistributionImportPanel.tsx` — 0 problemas.
- `npx vitest run tests/lib/order-distribution.test.ts` — 6 testes passando.
- NÃO VERIFICADO: a tela nunca foi aberta com sessão autenticada; a RPC não foi executada.

## Estado final

- PRONTO
