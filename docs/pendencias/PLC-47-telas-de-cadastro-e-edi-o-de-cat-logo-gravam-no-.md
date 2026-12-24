# PLC-47 — Telas de cadastro e edição de catálogo gravam no catálogo externo somente leitura (403)

- Origem: F. Funcionalidades órfãs, stubs e decisões de escopo (Planos de melhorias e correções)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: M
- Impacto no negocio: o administrador preenchia três abas de formulário de produto em
  `/admin/cadastros/produtos/novo`, clicava em salvar e recebia erro genérico. Nada era gravado, porque o
  catálogo mestre é somente leitura por decisão de arquitetura — e a tela não dizia isso em lugar nenhum.
  Na aba de importação em massa o erro se repetia **linha a linha** da planilha.

## Estado real conferido (18/12/2026)

A decisão de escopo que a ficha pedia **já estava tomada e aplicada em parte do produto** — o que faltava
era ela chegar nesta tela. Cadeia medida ponta a ponta:

| passo | arquivo:linha | o que acontece |
| --- | --- | --- |
| submit da tela | `src/pages/ProductRegistrationPage.tsx:56` | chama `createProduct` |
| hook | `src/hooks/useProductRegistration.ts:181` | chama `productsDb.create` |
| cliente | `src/hooks/useProductRegistration.ts:127,143` | `productsDb` vem de `useExternalProducts()` |
| ponte | `src/hooks/useExternalDatabase.ts:173-174` | `invoke('insert', { data })` |
| edge | `supabase/functions/external-db-bridge/index.ts:893-895` | recusa a operação |
| permissão | `supabase/functions/_shared/external-db-config.ts:140-144` | `PERMISSIONS.products = ['select']` |

Ou seja: **403 garantido**, sempre, nas três abas (Individual, Catálogo completo e Importação em massa).

A convenção para declarar isso na UI já existe em `src/lib/external-db/bridge.ts:95-101`
(`CATALOG_MASTER_READ_ONLY` + `CATALOG_READ_ONLY_MESSAGE`) e já é aplicada em
`src/pages/admin/AdminProductFormPage.tsx:31,381,428`. Esta tela era a que tinha ficado de fora.

## O que foi feito

1. `src/pages/ProductRegistrationPage.tsx` — alerta `Catálogo somente leitura` acima das abas, explicando
   que o cadastro é feito no Promo Gifts V4 e chega por sincronização; e guarda no `handleFullSubmit`.
2. `src/hooks/useProductRegistration.ts` — guarda como **primeira** instrução de `createProduct`, antes de
   `setIsSubmitting(true)`. Uma guarda só cobre as três abas, porque as três passam por este hook, e o
   botão não fica preso em "enviando".
3. Nenhum log de auditoria é mais gravado para um produto que o bridge ia recusar.

## Camadas afetadas

- Front: `src/pages/ProductRegistrationPage.tsx`, `src/hooks/useProductRegistration.ts`
- Convenção reusada: `src/lib/external-db/bridge.ts`

## Regras de negocio

- O catálogo mestre (`doufsxqlfjyuvxuezpln`) é **somente leitura imposta por código** — ver `AGENTS.md`
  e `docs/agentes/banco.md`. Produto novo nasce no Promo Gifts V4 e chega aqui por sincronização.

## Raio de impacto

- `/admin/cadastros/produtos/novo` (as três abas). A edição por `AdminProductFormPage` já estava coberta.

## Dependencias

- Nenhuma. A constante e a mensagem já existiam.

## Criterio de aceite

- A tela avisa antes do preenchimento que o catálogo é somente leitura. ✅
- Nenhum dos três caminhos de submit chama o bridge. ✅
- Nenhum `toast` de sucesso e nenhum log de auditoria em gravação recusada. ✅

## Evidencia verificada

- `npx vitest run tests/pages/product-registration-catalogo-somente-leitura.test.tsx` → 2/2.
- `npx vitest run tests/hooks/useProductRegistration.somente-leitura.test.tsx` → 2/2; removendo a guarda
  de `createProduct`, 1 falha (regressão provada por execução).
- `node scripts/tscheck-files.mjs` nos 4 arquivos → `0 erro(s)`.
- `npx eslint` nos 4 arquivos → 0 erro; os 2 `max-lines-per-function` são herdados (as funções já
  passavam de 50 linhas antes desta mudança).

## Estado final

- RESOLVIDO (18/12/2026)
