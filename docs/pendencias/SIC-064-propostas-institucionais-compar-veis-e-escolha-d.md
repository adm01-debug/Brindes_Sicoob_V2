# SIC-064 — Propostas institucionais comparáveis e escolha de fornecedor

- Origem: 7. Aprovação (interna e link público) (Fluxos Sicoob)
- Status auditoria: NAO_INICIADA | Prioridade: P2 | Esforco: G
- Impacto no negocio: cooperativas cuja política exige 2 ou 3 cotações não conseguem cumprir a regra no portal.

## Estado real conferido

IMPLEMENTADO pela PLC-60 (mesma lacuna), migration
`supabase/migrations/20261224190000_plc60_cotacoes_institucionais_propostas.sql`:

- `sicoob_supplier_proposals` — proposta por fornecedor com quantidade, valor unitário, tributos,
  frete, validade, prazo de entrega, observações e `anexo_path` (campo existe; upload de arquivo
  ainda não tem tela própria).
- Versionamento real: UNIQUE `(quote_id, fornecedor_nome, versao)` — corrigir uma proposta cria a
  próxima versão e preserva a anterior para auditoria.
- `total_geral` gerado no banco: tela e relatório nunca divergem do mesmo número.
- `sicoob_quote_competition_status(uuid)` — quantos fornecedores distintos, mínimo de 2, se há
  exceção vigente e se a cotação está conforme.
- `sicoob_single_supplier_exceptions` — exceção de fornecedor único com justificativa escrita
  (30+ caracteres), categoria de motivo, autoridade nominal, revogação e trilha em
  `quote_audit_logs`; índice único parcial garante uma exceção ativa por cotação.
- `src/components/quotes/QuoteSupplierProposalsCard.tsx` na tela do orçamento: status de
  conformidade, comparação ordenada por total (empate: menor prazo), cadastro de proposta e
  registro/revogação de exceção.
- 7 testes em `tests/lib/supplier-proposals.test.ts`.

## O que falta (auditoria)

Núcleo coberto pela PLC-60. O que ainda não existe:

- Anexo de arquivo sem tela de upload; reabertura automática por mudança material não implementada (revogar/registrar de novo).

Item original:

tudo — cadastro de propostas com anexos, comparação, seleção com justificativa e reabertura por mudança material.

## Camadas afetadas

- `supabase/migrations/20261224190000_plc60_cotacoes_institucionais_propostas.sql`
- `src/services/sicoob/supplierProposalService.ts`
- `src/components/quotes/QuoteSupplierProposalsCard.tsx`
- 

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- [x] Cadastro de propostas versionadas
- [x] [x] Comparação com total comparável
- [x] [x] Exceção com justificativa e autoridade
- 

## NÃO VERIFICADO

- Migration da PLC-60 não aplicada em produção (sem credencial nesta sessão).
- Nenhuma sessão autenticada aberta: o card é comprovado por typecheck, lint e testes de unidade.

## Estado final

- PRONTO no núcleo (propostas comparáveis, exceção de fornecedor único com trilha);
  pendências residuais listadas acima.
