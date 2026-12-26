# PLA-T043 — Logout, revogação e troca de unidade

- Origem: Fase 5 — Rascunhos e notificações (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: P
- Impacto no negocio: em computador compartilhado de PA, dados de clientes e preços ficam salvos depois que o usuário sai.

## Estado real conferido

RESOLVIDO (logout já existia; resíduo de rascunho por unidade fechado em 2026-12-28)

## O que falta (auditoria)

limpeza ou expiração seletiva por ator e unidade e revalidação de escopo antes de restaurar.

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

- NAO INICIADO

## Remedição 2026-12-17 (verificação própria)

- `src/lib/auth/sensitive-browser-data.ts:39-44` lista os prefixos exatos (`autosave_`, `mockup_draft_v1_`, `search-history`, `simulator_wizard_session`, `voice-command-history`, `voice_command_history`, `simulator_preferences`);
- `supabase/functions/force-global-logout/index.ts:36-50` implementa `revogarSessoesDaUnidade` com `scope: "cooperativa"` filtrando `cooperativa_id`;
- `tests/lib/auth/sensitive-browser-data.test.ts` cobre os prefixos (4 testes).

O `o_que_falta` descrevia exatamente o que existe hoje no arquivo citado por ele mesmo — o item ficou aberto por inércia.

## Verificação 2026-12-28 (resíduo: rascunho do simulador)

O logout/revogação já estava coberto (acima). O que restava do item — *"limpeza ou
expiração seletiva por ator e unidade"* — vivia em `simulator_wizard_drafts`: a
tabela tinha só `user_id`, então quem atende mais de uma cooperativa via o rascunho
da outra, e nada nunca saía (a tabela só crescia).

Implementado:

- `supabase/migrations/20261228170000_pla_t043_rascunho_por_unidade_e_expiracao.sql`
  — `unit_id` + `expires_at` (30 dias, renovado a cada edição do conteúdo);
  índice `(user_id, unit_id, updated_at DESC)`; policy de SELECT recriada com
  `expires_at > now()` **e a de INSERT amarrada a
  `public.current_user_cooperativa_id()`** — a unit vem do perfil, não do corpo do
  request; `purge_expired_simulator_wizard_drafts()` (`SECURITY DEFINER`, só
  `service_role`) agendada às 4h17.
- `src/hooks/simulator/useWizardDrafts.ts` — consulta filtra por `unit_id` quando há
  unidade ativa; sem unidade (dev/admin) mantém o comportamento anterior, para não
  esvaziar a lista de quem já via os rascunhos; `unit_id` gravado no mesmo INSERT.
  Tabela acessada por `untypedFrom` — a coluna nasceu depois do schema gerado.

Dois defeitos da própria migration que o ensaio pegou e corrigiu:

1. **A policy antiga sobrevivia.** Criar uma policy nova não substitui a existente, e
   policies permissivas se somam por OR: `expires_at > now()` não filtrava nada e
   outro usuário lia o rascunho alheio. A policy foi recriada com o mesmo nome.
2. **`expires_at` virava imutável.** O trigger renovava em *todo* UPDATE, então nem
   a administração conseguia vencer um rascunho e o purge nunca teria o que apagar.
   Agora só renova quando o conteúdo muda; prazo ajustado a mão é respeitado.

Verificação executada:

- `python3 scripts/qa/simular-rascunho-por-unidade.py` → **19/19 APROVADO** em
  Postgres 16 descartável, com a base de policies real (`TO authenticated`) e
  `SET LOCAL ROLE authenticated`. Rodado também com o trigger ingênuo restaurado:
  **REPROVADO** — o ensaio mede o que diz medir.
  (`docs/execucao/evidencias/rascunho-por-unidade-e-expiracao.json`)
- `npx vitest run tests/hooks/wizard-drafts-unidade.test.ts` → 2/2. Sem o filtro,
  **1 falha** (verificado removendo-o e restaurando o arquivo).
- Suíte do simulador + o teste novo: **23/23**.
- `npx tsc --noEmit` limpo; `npx eslint` nos arquivos tocados: 0 erros
  (permanece o `max-lines-per-function` herdado).

NÃO VERIFICADO: a migration não foi aplicada em produção (está na PR, regra 8).

## Estado final

- RESOLVIDO (implementação + ensaio em banco descartável + testes). Aplicação da
  migration em produção depende do caminho oficial.
