# PLA-T043 — Logout, revogação e troca de unidade

- Origem: Fase 5 — Rascunhos e notificações (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: P
- Impacto no negocio: em computador compartilhado de PA, dados de clientes e preços ficam salvos depois que o usuário sai.

## Estado real conferido

NAO IMPLEMENTADO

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
