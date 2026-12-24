# SIC-141 — Parâmetros operacionais por cooperativa

- Origem: 15. Expansão para segunda cooperativa (Fluxos Sicoob)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: G
- Impacto no negocio: a segunda cooperativa com regras diferentes exige mudança de código.

## Estado real conferido

**NAO IMPLEMENTADO** era verdade: `git grep` por `p_prazo|prazo_dias|sla_dias`
em todo `supabase/migrations` não retornava nada de Sicoob. A tabela `cooperativas`
(`20260502143127`) só tem identidade (nome, código, CNPJ, cidade, UF) — nenhuma
política operacional. Toda decisão de prazo/minimo vivia em constante de código ou
na tela, e a única parametrização existente era por **PA** (`pa_budgets`), não por
cooperativa.

## O que falta (auditoria) — entregue

- `supabase/migrations/20261224140000_sic141_parametros_operacionais_por_cooperativa.sql`
  — tabela `sicoob_parametros_cooperativa` com `janela_pedido_dias`,
  `prazo_ocorrencia_dias`, `minimo_pedido_valor`, `sla_atendimento_horas`,
  período de vigência e motivo. **Versionada, não editável**: índice único parcial
  garante uma linha aberta por cooperativa; troca fecha a anterior (`vigente_ate`).
  Auditoria do Sicoob pergunta "qual era o prazo em março" — `UPDATE` apagaria a resposta.
- RPC `sicoob_parametros_vigentes(uuid)` — devolve os parâmetros ou os defaults com
  `configurado = false`. Nenhuma cooperativa existente muda de comportamento ao aplicar.
- RPC `sicoob_definir_parametros_cooperativa(...)` — `SECURITY DEFINER`,
  `search_path` fixo, exige admin/manager **ou** acesso à cooperativa, e exige motivo.
- `src/lib/sicoob/cooperative-parameters.ts` — validação (inteiro, faixa, teto),
  `diferencas` para o histórico ficar legível, `atendeMinimo`.
- `src/hooks/sicoob/useCooperativeParameters.ts`, `useSaveCooperativeParameters`.
- `src/pages/admin/AdminParametrosCooperativaPage.tsx` — seleção de cooperativa,
  4 campos com ajuda, motivo obrigatório, aviso quando ainda usa padrão.
- Rota `/admin/parametros-cooperativa` registrada em `routes/config/admin.ts`, item
  na sidebar e **entrada no `route-matrix.ts`** — sem isso a rota existiria e não abriria.
- `tests/lib/sicoob/cooperative-parameters.test.ts` — 19 testes, incluindo um que
  prova que os defaults do TS espelham os do banco.

## Decisão de arquitetura

Os defaults estão duplicados (SQL e TS) **de propósito**, com teste que compara os
dois. Uma fonte só exigiria uma chamada de rede para renderizar formulário vazio;
a duplicação sem teste é que seria o erro.

## Camadas afetadas

- Banco: 1 tabela, 2 RPCs, index único parcial
- Front: lib, hook, página, rota, RBAC, sidebar

## Regras de negocio

- Alterar parâmetro é sempre criar versão nova, com motivo.
- Cooperativa sem configuração opera exatamente como antes (defaults).

## Raio de impacto

- Aditivo. Nenhuma RPC existente foi alterada; nenhuma tela existente mudou.

## Dependencias

- `cooperativas` e `user_can_access_cooperativa` (já em `main`).

## Criterio de aceite

- [x] Tabela versionada por cooperativa
- [x] Sem configuração = comportamento atual
- [x] Só admin/manager (ou acesso à cooperativa) altera
- [x] Motivo obrigatório
- [x] Rota protegida e alcançável pela sidebar
- [ ] Migration aplicada em produção — **NÃO VERIFICADO** (sem credencial nesta sessão)

## Estado final

- PRONTO (código + testes). Aplicação da migration pendente.
