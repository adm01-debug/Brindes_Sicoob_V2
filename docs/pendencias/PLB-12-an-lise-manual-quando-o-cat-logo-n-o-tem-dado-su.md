# PLB-12 — Análise manual quando o catálogo não tem dado suficiente

- Origem: Personalização, custo e prazo (Plano original, benchmark e backlog)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: M
- Impacto no negocio: produtos sem ficha completa ficam fora da compra ou são comprados no escuro.

## Estado real conferido

NAO EXISTIA NADA. Busca por `analise_tecnica`, `technical_analysis`,
`solicitarAnalise` em `src/` e `supabase/migrations/` retornava zero. A ficha do
produto (`ProductSpecsCard`, `ProductDetailHeroSections.tsx:282`) só mostrava os
campos que existiam: quando faltava dimensão ou material, o cooperado simplesmente
não via nada e não tinha a quem pedir. O caminho real era o WhatsApp pessoal.

O que **já existia** e foi reaproveitado em vez de duplicado: o canal de chamados
da PLB-49 (`support_tickets` + `support_ticket_events` +
`support_open_ticket`), com protocolo `SUP-AAAA-NNNNN`, trilha de eventos, RLS
por autor e atendimento por supervisão.

## O que foi entregue

1. **Definição única de "ficha suficiente"** —
   `avaliarFichaDoProduto()` em `src/lib/sicoob/productTechnicalAnalysis.ts`
   devolve as peças que faltam (`dimensoes`, `material`, `capacidade`, `peso`,
   `personalizacao`, `embalagem`), se a ficha está `completa` e se o que falta é
   apenas complementar.
2. **Regras que não inventam defeito** — `capacity_ml` nulo é dado faltando;
   `capacity_ml` zero significa "não é recipiente" e não é cobrado. Peso só é
   cobrado depois que existe volume, porque peso de um produto sem volume não é
   regra de negócio.
3. **Protocolo ligado ao produto** — migration
   `20261224170000_plb12_analise_tecnica_de_produto_sem_ficha.sql` adiciona a
   categoria `analise_tecnica` ao CHECK de `support_tickets` e cria
   `support_request_technical_analysis(product_id, product_name,
   pecas_faltantes, observacao)`, que abre o chamado com `referencia = produto`,
   `pagina = /produto/<id>` e um evento inicial listando o que falta. O autor
   vem sempre de `auth.uid()`, nunca do corpo da chamada.
4. **Botão na ficha** — `TechnicalAnalysisRequest` aparece dentro do
   `ProductSpecsCard` somente quando a ficha está incompleta, mostra em texto o
   que falta, deixa uma observação opcional e, ao enviar, troca o formulário pelo
   protocolo registrado. Nada de "fale com o administrador".
5. **Atendimento** — o chamado entra na mesma fila da Central de Ajuda; a
   supervisão responde por `support_update_ticket`, sem tela nova.

## Camadas afetadas

- `src/lib/sicoob/productTechnicalAnalysis.ts` — avaliação e rótulos.
- `src/components/products/TechnicalAnalysisRequest.tsx` — hook, formulário,
  protocolo e o bloco na ficha.
- `src/pages/product-detail/ProductDetailHeroSections.tsx` — `ProductSpecsCard`
  passa a renderizar o bloco.
- `src/services/supportTicketsService.ts` — categoria nova e
  `requestProductTechnicalAnalysis`.
- `supabase/migrations/20261224170000_plb12_*.sql` — CHECK + função.
- `tests/lib/sicoob/product-technical-analysis.test.ts` — 14 testes.

## Regras de negocio

- Faltando peça essencial (dimensões ou material), o produto continua visível,
  mas a ficha avisa e oferece a análise.
- Faltando só detalhe complementar, a análise ainda pode ser pedida; o rótulo
  `apenasComplementar` permite que outras telas tratem como aviso, não bloqueio.
- Produto com ficha completa não renderiza nada: nenhum ruído na tela.
- Um pedido de análise por clique; o botão desabilita enquanto envia e o
  formulário some depois do protocolo.

## Raio de impacto

- Nenhuma tabela nova: só um valor a mais no CHECK de categoria, retrocompatível
  com os chamados já gravados.
- `support_tickets` já tem RLS e limite antiabuso de 20 chamados abertos por
  pessoa, herdado pela análise técnica.
- A ficha do produto ganha um bloco condicional; nenhuma seção existente foi
  removida ou reordenada.

## Dependencias

- PLB-49 (canal de suporte com protocolo) — já em produção.
- Catálogo externo (`Product.dimensions`, `materials`, `packingType`) — SSOT do
  Promo Gifts.

## Criterio de aceite

- [x] Ficha completa não mostra o bloco.
- [x] Ficha incompleta lista exatamente as peças ausentes.
- [x] Solicitação cria chamado `analise_tecnica` com protocolo e referência ao
      produto.
- [x] Autor do chamado é a sessão, não o cliente.
- [x] UI mostra o protocolo depois de registrar.
- [x] 14 testes de avaliação e rótulos.
- [x] `check-typecheck-baseline`, `check-single-write-path` e ESLint verdes.

## Estado final

- PRONTO (código, migration e testes). NAO VERIFICADO em produção: a migration
  não foi aplicada neste ambiente (sem credencial de Supabase) e a tela não foi
  aberta com sessão autenticada. A verificação foi typecheck, lint e 316 testes
  de unidade verdes.
