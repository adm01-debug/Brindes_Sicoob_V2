# SIC-015 — Múltiplos vínculos e contexto ativo (cooperativa/PA) visível

- Origem: 2. Usuários e papéis (Fluxos Sicoob)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: quem atende mais de um PA não consegue trabalhar; o usuário não vê em nome de qual unidade está comprando.

## Estado real conferido

IMPLEMENTADO (NÃO VERIFICADO em tela real com sessão autenticada)

O bloqueio era estrutural, não de tela: a unidade do usuário morava em
`profiles.cooperativa_id` e `profiles.pa_id`, colunas escalares. Todo RLS do
Sicoob resolve a unidade por `(SELECT p.cooperativa_id FROM public.profiles p
WHERE p.user_id = auth.uid())`, e `AuthContext.tsx:505-506` espelhava o mesmo
valor único. Com uma coluna só, um segundo vínculo não tem onde existir: o
usuário não é daquela cooperativa para o banco, e nenhuma tela o mostraria.

## O que foi entregue

1. **Coleção de vínculos** — migration `20261224180000_sic015_multiplos_vinculos_e_contexto_ativo.sql` cria `user_unit_links(user_id, cooperativa_id, pa_id, papel, ativo)`, com unicidade por (usuário, cooperativa, PA) e índice parcial para o caso de vínculo com a cooperativa inteira (PA nulo). Backfill a partir de `profiles`, sem duplicar.
2. **Contexto ativo** — `user_active_unit(user_id, cooperativa_id, pa_id)`, uma linha por usuário.
3. **RLS herdada, não reescrita** — `current_user_cooperativa_id()` e `current_user_pa_id()` já existiam e já eram lidas por todas as policies; passaram a devolver o contexto ativo quando existe, senão o vínculo principal de `profiles`. Nenhuma policy precisou mudar, e quem já tinha um vínculo só não percebe diferença.
4. **Troca validada no servidor** — RPC `switch_active_unit(uuid, uuid)`: recusa cooperativa sem vínculo ativo (ERRCODE 42501) e recusa PA que não pertença à cooperativa escolhida (23503). O cliente nunca decide o que pode.
5. **Serviço + hook** — `src/services/unitContextService.ts` (listar, ler, trocar, agrupar) e `src/hooks/sicoob/useUnitContext.ts`; troca invalida o cache `["sicoob"]`, porque o RLS devolve outra coisa depois da troca.
6. **Seletor no cabeçalho** — `UnitContextSwitcher` em `Header.tsx`, ao lado do badge de identidade. Só aparece quando há mais de uma unidade: com uma só, fica fora do caminho.
7. **AuthContext passa a espelhar o contexto ativo** — `cooperativaId`/`paId` preferem `user_active_unit` e caem no vinculo de `profiles` quando não há escolha, igual ao banco.

## Camadas afetadas

- Banco: `user_unit_links`, `user_active_unit`, `switch_active_unit`, `current_user_cooperativa_id`, `current_user_pa_id`
- Serviço: `src/services/unitContextService.ts`
- Hook: `src/hooks/sicoob/useUnitContext.ts`
- UI: `src/components/sicoob/UnitContextSwitcher.tsx`, `src/components/layout/Header.tsx`
- Contexto de auth: `src/contexts/AuthContext.tsx`
- Testes: `tests/lib/sicoob/unit-context.test.ts`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`
- O usuário só troca para unidade com vínculo ativo — o servidor confere, o cliente não decide.
- PA escolhido tem de pertencer à cooperativa escolhida.
- Um vínculo por (usuário, cooperativa, PA); vínculo com a cooperativa inteira (PA nulo) também é único.
- Sem escolha gravada, vale o vínculo principal de `profiles` — comportamento anterior preservado.

## Raio de impacto

- Toda policy que já chama `current_user_cooperativa_id()`/`current_user_pa_id()` passa a responder ao contexto ativo. Quem nunca troca de unidade não vê mudança.
- `AuthContext.cooperativaId/paId` passam a refletir a escolha; telas que leem esses valores (identidade visual SIC-005, filtros por PA) acompanham sem alteração própria.
- Código que lê `profiles.cooperativa_id` direto continua funcionando, mas ignora a troca de contexto. Migrar essas leituras é etapa seguinte.

## Dependencias

- `cooperativas` e `postos_atendimento` (FK dos vínculos).
- `is_supervisor_or_above()` para a leitura de supervisão.
- Migration **não aplicada** — depende do caminho aprovado de migration.

## Criterio de aceite

- 

## Verificação executada

- `npx tsc --noEmit -p tsconfig.app.json` — limpo.
- `npx eslint` nos 5 arquivos tocados — 0 erros (só avisos herdados de `AuthContext.tsx`).
- `npx vitest run tests/lib/sicoob/unit-context.test.ts` — **4/4 verdes**.
- `node scripts/check-typecheck-baseline.mjs` — 0/0, verde.
- `node scripts/check-single-write-path.mjs` — verde.

## NÃO VERIFICADO

- Migration não aplicada (sem credencial de Supabase nesta sessão). O SQL não foi executado contra o banco real.
- Nenhuma sessão autenticada aberta: o seletor e a troca não foram vistos funcionando em tela.
- Não há teste de integração de RLS provando que uma policy existente muda de resposta após a troca.

## Estado final

- PRONTO (pendente de aplicar migration e conferir em tela)
