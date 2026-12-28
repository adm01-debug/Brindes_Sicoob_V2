# PLB-36 — Exceções governadas com validade e limites

- Origem: Aprovação e governança (Plano original, benchmark e backlog)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: exceções viram combinados informais sem trilha.

## Estado real conferido

Nao existia nenhum mecanismo generico de excecao. O que ja existia:

- `sicoob_approval_policies` (PLB-12) — politica versionada e imutavel por versao, com
  `forbid_self_approval` e `require_active_membership`; `get_sicoob_order_approval_policy()` le a vigente.
- `sicoob_approval_requests` + `request_sicoob_order_approval()` / `sicoob_actor_can_approve()` (PLB-15) —
  trilha de solicitacao/decisao por pedido.
- `sicoob_single_supplier_exceptions` (PLC-60) — **unico** tipo de excecao existente, especifico de
  fornecedor unico em `quotes`, sem validade, sem limite de usos e sem recalculo das aprovacoes afetadas.

Faltava o que a auditoria pede: catalogo de tipos, segregacao entre quem solicita e quem decide, validade,
limite de usos e recalculo das solicitacoes pendentes quando a regra muda.

## O que foi entregue

**Banco** — `supabase/migrations/20261226120000_plb36_excecoes_governadas.sql`:

- `sicoob_policy_exceptions` com `tipo`, `escopo`, `escopo_id`, `regra_alvo`, `justificativa` (>= 30 chars),
  `valida_de`, `valida_ate`, `limite_usos`, `usos`, `status` e a trilha
  `solicitado_por` -> `decidido_por` / `revogado_por` (com motivo).
- CHECKs: escopo coerente com `escopo_id`, decisao sempre com prova (quem, quando, observacao),
  `usos <= limite_usos`, `valida_ate > valida_de`, justificativa minima.
- Indice unico parcial: **uma excecao viva por (tipo, escopo, escopo_id, regra_alvo)** — sem duplicidade
  concorrente para a mesma regra.
- `tg_sicoob_policy_exceptions_touch` (atualizado_em) e `tg_sicoob_policy_exceptions_segregacao`:
  quem solicita nao decide; nao se aprova excecao vencida; excecao aprovada vira imutavel
  (so revogacao muda o status).
- Autoridades: `plb36_pode_ver_excecao()` / `plb36_pode_decidir_excecao()` (admin, dev, supervisor por `rolesRaw`).
- RLS: SELECT/INSERT/UPDATE para `authenticated` com as autoridades acima; `anon` sem grant.
- `plb36_excecao_vigente(tipo, escopo, escopo_id, regra, momento)` — resolve a excecao aplicavel.
- `plb36_recalcular_solicitacoes(regra_alvo)` + `tg_plb36_recalcular_aprovacoes` — ao aprovar, revogar ou
  fazer expirar uma excecao, as solicitacoes de aprovacao pendentes da regra afetada sao recalculadas.
- `plb36_expirar_excecoes()` — fecha por vencimento (`status = 'expirada'`).
- `plb36_regra_afeta_excecao()` — mapa tipo -> regra de politica.
- RPCs: `plb36_solicitar_excecao`, `plb36_decidir_excecao`, `plb36_revogar_excecao`, `plb36_registrar_uso`.
- `plb36_fornecedor_unico_autorizado()` — leitura oficial da tabela PLC-60 pelo mecanismo novo
  (wrapper, **sem copiar dados** e sem quebrar a tela existente).

**Front**:

- `src/lib/sicoob/policyExceptions.ts` — `TIPOS_EXCECAO`, `ESCOPOS_EXCECAO`, `rotuloTipo`, `regraDoTipo`,
  `podeDecidir`, `podeRevogar`, `estaVigente`, `validarSolicitacao`, `descreverEscopo`, `usosRestantes`.
- `src/hooks/sicoob/usePolicyExceptions.ts` — `usePolicyExceptions`, `useSolicitarExcecao`,
  `useDecidirExcecao`, `useRevogarExcecao`, `useExpirarExcecoes`; toda escrita passa por RPC `plb36_*`
  (a tabela nao e escrita direto pelo client).
- `src/pages/admin/sicoob/tabs/PolicyExceptionsCard.tsx` — badges por status, tabela com tipo/escopo/validade/
  usos e dialogs `NovaExcecaoDialog`, `DecisaoDialog` e `RevogarDialog`.
- `src/pages/admin/sicoob/tabs/ApprovalPolicyTab.tsx` — card embutido na aba de politica de aprovacao;
  `PoliciesCard` e `PolicyGovernanceSections` extraidos para nao estourar o limite de complexidade.
- `tests/lib/policy-exceptions.test.ts` — 6 testes das regras de dominio.

## O que NAO foi coberto

- **Aplicacao da migration em producao** — nenhuma credencial Supabase nesta sessao; as tabelas e RPCs
  **nao existem** no banco. Ver "Estado final".
- Notificacao ativa ao solicitante quando a excecao e decidida (o recalculo atualiza o status; nao envia e-mail).
- Migracao das linhas antigas de `sicoob_single_supplier_exceptions` para a tabela nova — decisao consciente:
  o wrapper le as duas fontes, entao nao ha perda nem dado duplicado.
- Tela nunca aberta em navegador autenticado.

## Camadas afetadas

- Banco: nova tabela, 2 triggers, 1 indice unico parcial, RLS + autoridades, 4 RPCs, 2 funcoes de recalculo.
- Lib de dominio: `src/lib/sicoob/policyExceptions.ts`.
- Dados: `src/hooks/sicoob/usePolicyExceptions.ts`.
- UI: `PolicyExceptionsCard.tsx` + `ApprovalPolicyTab.tsx`.
- Testes: `tests/lib/policy-exceptions.test.ts`.

## Regras de negocio

- Excecao so vale com **tipo previsto na politica**, **justificativa** (>= 30 caracteres), **janela de
  validade** e, quando aplicavel, **limite de usos**.
- **Segregacao**: quem solicita nao decide. Se a mesma pessoa aparece nas duas pontas, o trigger recusa.
- **Uma excecao viva por escopo**: pedir de novo o mesmo escopo enquanto a anterior vale e bloqueado pelo
  indice unico parcial.
- **Aprovada e imutavel**: mudanca posterior so por revogacao, com motivo e autor.
- **Vencida nao aprova**: decisao depois de `valida_ate` e recusada; o vencimento e aplicado por
  `plb36_expirar_excecoes()`.
- **Recalculo**: aprovar/revogar/expirar invalida as solicitacoes pendentes da regra afetada — a fila de
  aprovacao nao fica presa a um combinado que mudou.
- Ver `docs/agentes/regras-dominio.md`.

## Raio de impacto

- `sicoob_approval_requests` passa a sofrer recalculo por trigger — leitura das solicitacoes pendentes da
  mesma `regra_alvo`; nenhum pedido historico e alterado.
- `sicoob_single_supplier_exceptions` (PLC-60) continua intacta; o wrapper e somente leitura.
- `ApprovalPolicyTab.tsx` foi refatorado em dois componentes — comportamento da aba preservado, diff de JSX
  apenas estrutural.

## Dependencias

- PLB-12 (politica versionada) e PLB-15 (solicitacao de aprovacao) — usados, nao alterados.
- PLC-60 (`sicoob_single_supplier_exceptions`) — lida via wrapper `plb36_fornecedor_unico_autorizado()`.
- PLB-39 (fluxo formal de revisao) consome o recalculo criado aqui.
- Aplicacao da migration em producao (regra 8: depende do dono).

## Criterio de aceite

- [x] Catalogo de tipos de excecao definido e compartilhado entre servidor e client.
- [x] Solicitacao e decisao em pontas separadas, com recusa explicita de auto-decisao.
- [x] Validade obrigatoria e expiracao automatica.
- [x] Limite de usos respeitado e contabilizado por `plb36_registrar_uso`.
- [x] Recalculo das aprovacoes pendentes ao aprovar/revogar/expirar.
- [x] UI na aba de politica de aprovacao com solicitacao, decisao e revogacao.
- [x] Testes de dominio verdes (`npx vitest run tests/lib/policy-exceptions.test.ts` → 6 passed).
- [x] `npx tsc --noEmit -p tsconfig.app.json` limpo.
- [x] `npx eslint` nos arquivos tocados sem erros.
- [ ] Migration aplicada e conferida em producao — **NAO VERIFICADO** (sem credencial Supabase).

## Estado final

- Codigo completo e validado estaticamente (tsc, eslint, vitest). PR aberta em
  `copilot/chore-stub5-241223-2000`.
- **NAO VERIFICADO em runtime**: migration nao aplicada, RPCs inexistentes em producao, tela nao aberta em
  navegador autenticado. A funcionalidade so passa a operar depois da aplicacao da migration pelo caminho
  oficial (PR #1235 — regra 8).