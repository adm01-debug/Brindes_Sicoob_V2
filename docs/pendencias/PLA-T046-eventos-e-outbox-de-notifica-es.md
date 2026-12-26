# PLA-T046 — Eventos e outbox de notificações

- Origem: Fase 5 — Rascunhos e notificações (Plano de encerramento (100 etapas))
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: M
- Impacto no negocio: aprovador pode não ser avisado de pedido de desconto ou comentário.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

catálogo de eventos e destinatários e intenção transacional para os demais eventos.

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

## Estado final

**O que já existia (conferido, não reescrito):**

- A **solicitação** e a **decisão** de desconto já eram transacionais. O trigger
  `notify_discount_approval_request` (`20260414193435:134-197`, `BEFORE INSERT OR UPDATE
  ON public.discount_approval_requests`) grava em `workspace_notifications` na mesma
  transação da RPC. O que roda no navegador (`useDiscountApproval`) é redundância, não a
  única via — por isso nada mudou ali.
- `src/lib/sicoob/notification-events.ts` já cataloga os 8 eventos do fluxo Sicoob.

**O defeito encontrado — `notify_internal_event` nunca funcionou:**

A rotina criada na SIC-114 (`20261221180000_sic114_...sql:50-51`) faz:

```sql
JOIN public.roles r ON r.id = p.role_id
```

`public.roles` **não existe** em nenhum lugar do schema, e `public.profiles` tem
`role text`, não `role_id`. A autoridade real de papel é `public.user_roles` +
`public.has_role(...)`. Toda chamada lançava `relation "public.roles" does not exist`, e
`notificationService.ts:41-43` engolia o erro num `catch` com `console.error`. Resultado:
**arte, avaria, remessa e documento nunca avisaram ninguém** — falha silenciosa desde o
dia em que nasceu.

**O que passou a existir** (`supabase/migrations/20261228120000_pla_t046_catalogo_eventos_e_outbox.sql`):

1. `public.notification_event_catalog` — um registro por evento (origem, descrição, papéis
   de destino, tipo, categoria, prioridade, canais, se é transacional, se está ativo).
   9 eventos semeados com `ON CONFLICT DO UPDATE`, então reaplicar não duplica nem apaga
   ajuste local. RLS ligada com **policy só de leitura**: o catálogo muda por migration,
   nunca pela tela. `authenticated` recebe `SELECT` e perde `INSERT/UPDATE/DELETE`.
2. `notify_internal_event` reescrita para resolver por `user_roles JOIN profiles`, filtrando
   `is_active` e `deleted_at`, excluindo o próprio chamador.

**Segundo defeito, achado pelo ensaio:** a primeira versão do conserto filtrava os papéis
com `WHERE r::app_role::text = r` para descartar papel inválido. O Postgres avalia o cast
**antes** do `WHERE`, então um papel inexistente derrubava a chamada inteira em vez de ser
ignorado. Corrigido comparando contra `enum_range(NULL::app_role)::text`, que não converte.
O ensaio pegou isso — sem ele o bug teria ido para produção.

**Verificação:** `scripts/qa/simular-catalogo-eventos-notificacao.py` roda em
`postgres:16-alpine` descartável, com `anon/authenticated/service_role` criados e a
migration aplicada de verdade. **17 casos, todos aprovados**, incluindo:

- a função original **falha** por referenciar `public.roles` (o bug, reproduzido);
- o conserto avisa os 2 admins ativos, e não avisa o chamador nem o usuário inativo;
- papel inexistente devolve 0 em vez de explodir;
- papel fora do enum é ignorado e os válidos continuam valendo;
- sem sessão a função recusa; título vazio recusa;
- catálogo com 9 eventos, todos com destino; reaplicar a migration mantém 9;
- `authenticated` só lê; RLS ligada; uma única policy.

Ligado em `ci.yml` e `sicoob-ci.yml`.

**O que continua faltando (não é deste item):** nenhum fluxo novo usa o catálogo ainda —
os 9 eventos são o vocabulário, e cada tela que emitir um deles deve chamar
`notify_internal_event` com o nome do catálogo. O ensaio garante que a chamada funciona;
conectar cada emissor restante é trabalho por fluxo.
