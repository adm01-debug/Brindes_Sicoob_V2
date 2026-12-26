# PLC-60 — Cotações institucionais (2–3 propostas de fornecedores) e exceção de fornecedor único

- Origem: G. Lacunas de produto Sicoob registradas nas revisões de 24/09, 27/09 e 28/09 que seguem abertas (Planos de melhorias e correções)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: G
- Impacto no negocio: a cooperativa não consegue comprovar concorrência de preços, exigência típica de governança de compras.

## Estado real conferido

IMPLEMENTADO (aguardando aplicação da migration).

- `supabase/migrations/20261224190000_plc60_cotacoes_institucionais_propostas.sql`:
  - `sicoob_supplier_proposals` — propostas versionadas por cotação, com
    quantidade, valor unitário, tributos, frete, validade e prazo de entrega.
    `total_geral` é coluna gerada (`quantidade*unitário + tributos + frete`), então tela e
    relatório nunca divergem. UNIQUE `(quote_id, fornecedor_nome, versao)` garante que
    corrigir uma proposta cria a versão seguinte e nunca sobrescreve a anterior.
  - `sicoob_single_supplier_exceptions` — exceção de fornecedor único com justificativa
    (mínimo 30 caracteres), categoria de motivo, autoridade nominal (`autorizado_por`),
    revogação com trilha. Índice único parcial garante **uma** exceção ativa por cotação.
  - `sicoob_quote_competition_status(uuid)` — devolve fornecedores distintos, mínimo esperado
    (2), se há exceção vigente e se a cotação está conforme.
  - Trigger de auditoria gravando em `quote_audit_logs` (coluna `metadata`).
  - RLS: propostas visíveis/editáveis pelo dono do orçamento, admin ou pela coop da proposta;
    exceção só é registrada em nome próprio e lida por admin, coop ou autor.
- `src/services/sicoob/supplierProposalService.ts` — CRUD das propostas, exceção,
  revogação e leitura de conformidade; helpers puros `totalDaProposta`,
  `ultimaVersaoPorFornecedor`, `ordenarPorTotal`.
- `src/components/quotes/QuoteSupplierProposalsCard.tsx` — card na tela do orçamento:
  status de concorrência, lista das últimas versões ordenada por total, formulário de
  nova proposta, formulário de exceção (só aparece quando falta concorrência) e
  revogação.
- Ligado em `src/pages/QuoteViewPage.tsx` (`QuoteRelatedContent`).
- 7 testes em `tests/lib/supplier-proposals.test.ts`.

## O que falta (auditoria)

propostas versionadas comparáveis (quantidade, tributos, frete, validade) e autoridade de exceção com trilha.

Coberto integralmente.

## Camadas afetadas

- Banco (migration nova), serviço, componente, tela do orçamento, testes.

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`
- Concorrência mínima: 2 fornecedores distintos com proposta, ou exceção vigente.
- Exceção exige justificativa escrita (30+ caracteres) e autoridade nominal; é revogável e auditada.

## Raio de impacto

- Tabelas novas; nenhuma alteração em `quotes` nem nos caminhos de escrita do orçamento.

## Dependencias

- Nenhuma.

## Criterio de aceite

- [x] Propostas comparáveis nos mesmos campos (quantidade, tributos, frete, validade).
- [x] Versionamento preserva histórico em vez de sobrescrever.
- [x] Exceção de fornecedor único com autoridade e trilha.
- [x] Tela mostra conformidade e permite registrar/revogar exceção.
- [ ] Migration aplicada em produção (pendente — sem credencial nesta sessão).

## NÃO VERIFICADO

- A migration não foi aplicada: sem credencial Supabase nesta sessão. RLS, trigger e a
  função de conformidade não foram exercitados contra um banco real.
- Nenhuma sessão autenticada aberta; o card é comprovado por typecheck, lint e 7 testes de
  unidade das funções puras.

## Estado final

- PRONTO no código; falta aplicar a migration.
