# DB-11 — Assinatura digitalizada do vendedor nos PDFs

- Origem: Orçamentos (Banco e migrations)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: a proposta sai sem a assinatura do vendedor, um detalhe de formalidade comercial que foi planejado.

## Estado real conferido

PARCIALMENTE PRONTO ANTES — a infraestrutura ja existia e o codigo nao usava.

- `profiles.signature_url` e o bucket `signatures` foram criados em
  `supabase/migrations/20260220174735_*.sql` (bucket publico, insert/update restrito ao dono da
  pasta). Nenhuma migration nova foi necessaria.
- `ProposalTemplateData.seller.signatureUrl` ja estava **declarado** em
  `src/components/pdf/ProposalHtmlTemplate.tsx`, mas nunca era preenchido nem renderizado — campo
  morto desde a criacao.
- O PDF real (`src/components/pdf/ProposalSections.tsx`, `FooterSection`) desenhava o nome do
  vendedor em fonte manuscrita Sacramento: uma **simulacao** de assinatura, nao a assinatura do
  vendedor.

## O que foi entregue

- **Tipo**: `signature_url` adicionado a `Profile` em `src/types/users.ts`.
- **Tela**: `SignatureSection` em `src/pages/MeuPerfilPage.tsx` — envio para o bucket `signatures`
  no caminho `${userId}/assinatura.${ext}`, reutilizando `validateAvatarFile` (PNG/JPG/WEBP, 2 MB),
  preview, gravacao em `profiles.signature_url` e botao remove. Extraidos `useClearProfileField` e
  `usePickFile` para nao duplicar a mutacao de limpeza com a foto.
- **Fluxo**: `useProposalData` (`src/pages/quote-view/useQuoteViewData.ts`) passa
  `signatureUrl: profile?.signature_url` para `buildProposalData`.
- **PDF**: `FooterSection` renderiza `<img>` (46px de altura, ate 180px de largura) quando ha
  assinatura e mantem a fonte manuscrita quando nao ha — nenhuma proposta existente muda de
  aparencia ate o vendedor cadastrar a imagem.

## O que NAO foi coberto

- `ProposalHtmlTemplate.tsx` (caminho de pre-visualizacao/impressao do navegador) segue
  renderizando o nome em fonte manuscrita; so o PDF usa a imagem. Diferenca cosmetica entre os dois
  caminhos, registrada como pendencia.
- Nao ha controle de vigencia por assinatura (mesma imagem vale para toda proposta do vendedor).
- Nao ha restricao de papel na escrita: qualquer autenticado grava apenas a propria pasta
  (politicas existing do bucket).

## Camadas afetadas

- `src/types/users.ts`
- `src/pages/MeuPerfilPage.tsx`
- `src/pages/quote-view/useQuoteViewData.ts`
- `src/components/pdf/ProposalSections.tsx`
- Banco: nenhum DDL novo (coluna e bucket ja existiam)

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Proposta em PDF (rodape) — so muda quando ha assinatura cadastrada.
- `MeuPerfilPage` ganha um card novo.
- Nenhuma outra tela le `signature_url`.

## Dependencias

- Bucket `signatures` e coluna `profiles.signature_url` (ja em producao desde 20260220174735).

## Criterio de aceite

- Vendedor envia a imagem em Meu Perfil e a ve na hora.
- PDF seguinte sai com a imagem no rodape, no lugar da fonte manuscrita.
- Remover a assinatura volta o PDF ao comportamento anterior.
- Typecheck, lint e baseline de tipagem sem regressao.

## Estado final

- IMPLEMENTADO (codigo) — verificacao visual do PDF **NAO VERIFICADA**: esta sessao nao tem
  credencial do Supabase nem sessao autenticada de UI; o rodape com imagem nao foi impresso de fato.
  Verificacao feita: `tsc --noEmit` limpo, `eslint` 0 erros nos 4 arquivos, 172 testes verdes em
  `tests/lib/sicoob` + `supplier-proposals`, `check-typecheck-baseline` sem regressao.
