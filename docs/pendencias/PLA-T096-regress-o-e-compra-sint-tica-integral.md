# PLA-T096 — Regressão e compra sintética integral

- Origem: Fase 10 — Experiência, segurança e lançamento (Plano de encerramento (100 etapas))
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: G
- Impacto no negocio: sem ensaio geral, o primeiro cliente real é quem testa.

## Estado real conferido

Havia suíte, mas não havia compra. `e2e/flows/26-complete-flow.spec.ts` para em `/orcamentos/novo`:
confere que a tela abriu, o título e o painel "Itens do Orçamento" — e encerra. Nenhum spec levava um
produto do catálogo até o orçamento salvo. A "compra sintética" da ficha não existia.

## O que foi implementado

`e2e/flows/28-compra-sintetica.spec.ts` — dois casos no project `chromium-authed`:

1. **catálogo → item → rascunho salvo → reaberto pela listagem.** Login, `/orcamentos/novo`, abre o
   diálogo "Adicionar Produto", clica no primeiro produto real do catálogo, confere que o item entrou
   no resumo (`1 item(ns) adicionado(s)`), preenche o nome do cliente pelo campo real
   (`[data-testid="quote-client-name"]`), aciona "Salvar Rascunho" e exige:
   - URL vira `/orcamentos/<uuid>` (o `completeQuoteSave` navega para a visualização do orçamento
     salvo — `useQuoteBuilderState.ts:543,550`);
   - o nome do cliente aparece na visualização;
   - reabrindo `/orcamentos/lista`, o orçamento continua lá (persistiu, não só redirecionou).
2. **item chega com preço.** O resumo não pode conter `R$ 0,00` — preço zerado é sintoma de item sem
   produto vinculado.

Seletores conferidos contra o código, nenhum inventado: `page-title-orcamento-novo`
(`QuoteBuilderPage.tsx:130`), botão `Produto` (`QuoteBuilderPage.tsx:222`), placeholder
`Buscar por nome ou SKU...` e os resultados como `button.group` (`QuoteBuilderProductSearch.tsx:78-97`),
`quote-client-name` (`ClientPicker.tsx:38`), rótulos `Salvar Rascunho`/`Salvar Alterações`
(`QuoteBuilderSummaryColumn.tsx:289-290`).

## Por que não é PRONTO

O spec **não foi executado nesta sessão**: sem `E2E_USER_EMAIL`/`E2E_USER_PASSWORD` o Playwright
ignora todo `flows/` (`playwright.config.ts:68-70`, `AUTHENTICATED_FLOW_IGNORE`) — `--list` devolve
0 testes. O que foi verificado é o typecheck do arquivo isolado (`tsc --noEmit … --strict`, exit 0).
A execução real depende das credenciais E2E que vivem só no CI.

Também continua faltando o que a ficha chama de "no candidato publicado": rodar o spec contra o deploy
de preview, não contra o dev server.

## Camadas afetadas

- `e2e/flows/28-compra-sintetica.spec.ts` (novo)

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`
- Nenhum dado real de cliente: o nome carrega o prefixo E2E da spec e é purgado pelo `cleanupOnFailure`.

## Raio de impacto

- Nenhum código de produção tocado; só cobertura.

## Dependencias

- Credenciais `E2E_USER_*` (existem no CI, não no ambiente local).
- Candidato publicado para a rodada de homologação.

## Criterio de aceite

- [x] Existe spec que percorre catálogo → item → salvamento → releitura.
- [x] Seletores conferidos contra o código de produção.
- [ ] Spec verde em execução real.
- [ ] Rodada completa de regressão contra o candidato publicado.

## Estado final

- PARCIAL: a compra sintética existe e está tipada; falta executar com credencial E2E e homologar no
  candidato publicado.
