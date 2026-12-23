# DOC-02 — "Copiar link" e "WhatsApp" na lista enviam URL interna, não o link de aprovação

- Origem: Tema A — README.md (raiz) e visão geral (Documentação funcional)
- Status auditoria: STUB/MOCK | Prioridade: P1 | Esforco: P
- Impacto no negocio: o cliente recebe um link que pede login e não consegue ver nem aprovar a proposta.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

gerar ou reutilizar o token de `quote_approval_tokens` (`useQuoteApproval`) e enviar `/approve/:token` ou `/proposta/:token`.

## Camadas afetadas

- 

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final


- **RESOLVIDO no codigo (medido em 01/12/2026).** `src/components/quotes/QuoteShareDialog.tsx`
  busca o token atual do orcamento, oferece "Gerar link publico" quando nao existe e so entao
  mostra o campo "Link publico de aprovacao" (`:115-117`). "Copiar link" copia esse link
  (`:119-121`) e "Enviar por WhatsApp" usa o mesmo valor (`:122-124`).
- A mensagem do WhatsApp e montada por `src/components/quotes/QuoteWhatsAppShare.tsx`
  (`buildWhatsAppMessage`, `:20`), que recebe `approvalLink` — nao a URL interna — e o telefone
  passa por `normalizePhoneForWhatsApp`.
- `src/components/quotes/QuoteApprovalLinkCard.tsx:100` faz a mesma copia na tela de detalhe.
  Nenhum ponto de compartilhamento usa mais rota interna que pede login.

- **PRONTO (conferido em codigo).** O estado descrito acima continua valido: o unico link
  compartilhavel sai de `QuoteShareDialog`, que le `quote_approval_tokens` via `useQuoteApproval` e monta
  `/proposta/<token>` (`QuoteShareDialog.tsx:25`). Nenhum ponto de compartilhamento usa rota interna.
