# PLB-31 — PDF da proposta: "Versão" mostra o status e selo de autenticidade sem verificação

- Origem: Proposta e solicitação (Plano original, benchmark e backlog)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: P
- Impacto no negocio: o documento afirmava autenticidade que nao podia ser comprovada (selo "Documento Autentico", hash tirado dos 8 primeiros caracteres do UUID e "Verificado em"), risco em auditoria.

## Estado real conferido

IMPLEMENTADO (2026-12-22).

- `src/components/pdf/proposal/ProposalFooter.tsx`: removidos o selo "Documento Autentico", a linha "Hash: ..." (que imprimia `idHash` ou "N/A") e o "Verificado em: <data de impressao>". O rodape passa a exibir apenas o QR que ja apontava para `/verificacao/:id` e o texto "Consulte este documento em" com a URL real — a pagina `/verificacao/:id` ja declara que confirma a existencia da proposta e a versao vigente, sem atestar assinatura digital. Versao impressa como `Versao N` a partir de `data.version`.
- `src/components/quotes/PdfGenerationDialog.tsx`: deixou de derivar `idHash` de `quoteId.slice(0, 8)`; passa a receber `quoteVersion` (versao real de `quotes.version`) e inicializa o contador com `quoteVersion ?? proposalData?.version ?? 1`; cada download incrementa a versao impressa.
- `src/pages/QuoteViewPage.tsx`: repassa `quoteVersion={quote.version}` ao dialogo.
- `src/pages/quote-view/useQuoteViewData.ts` (`buildProposalData`): preenche `quoteId` e `version` a partir do orcamento carregado.
- `src/components/pdf/ProposalHtmlTemplate.tsx`: removido `idHash` do `ProposalTemplateData`.

## O que faltava (auditoria)

imprimir o numero da versao; usar hash real do conteudo com verificacao, ou retirar o selo. Resolvido retirando o selo e o hash falso; a versao real do banco passa a ser impressa.

## Camadas afetadas

- `src/components/pdf/proposal/ProposalFooter.tsx`
- `src/components/quotes/PdfGenerationDialog.tsx`
- `src/components/pdf/ProposalHtmlTemplate.tsx`
- `src/pages/QuoteViewPage.tsx`
- `src/pages/quote-view/useQuoteViewData.ts`
- `tests/pdf/plb31-rodape-verificacao.test.ts`

## Criterio de aceite

- rodape sem "Documento Autentico", sem "Hash" e sem "Verificado em" — coberto por teste.
- QR continua apontando para `/verificacao/${data.quoteId}` — coberto pelo teste existente.
- versao impressa vem de `quotes.version`; teste garante ausencia de `useState(1)` e uso de `quoteVersion ?? proposalData?.version ?? 1`.
- dialogo sem `idHash`; proposta carrega `quoteId` e `version` do banco.

## Estado final

IMPLEMENTADO e testado (`tests/pdf/plb31-rodape-verificacao.test.ts`).

- **PRONTO (conferido em codigo e teste).** O rodape nao atesta mais o que nao pode provar:
  - selo "Documento Autentico", linha "Hash:" e "Verificado em" removidos de `ProposalFooter.tsx`;
  - `PdfGenerationDialog.tsx` nao deriva mais `idHash` de `quoteId.slice(0, 8)` — recebe `quoteVersion` real
    de `quotes.version` e incrementa por download;
  - `QuoteViewPage.tsx` repassa `quoteVersion={quote.version}`; `useQuoteViewData.ts` preenche `quoteId` e
    `version` do orcamento carregado;
  - o QR continua apontando para `/verificacao/:id`, que declara apenas existencia e versao vigente.
- **Teste:** `tests/pdf/plb31-rodape-verificacao.test.ts` — **8/8 verdes** em 18/12/2026.

