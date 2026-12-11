# EDG-55 — Capacidade esgotada: teto de funções do plano Supabase batido

- Origem: Governança (documentação, segredos, capacidade) (Edge Functions e integrações)
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: P
- Impacto no negocio: 4 funcionalidades reais ficam fora do ar (passkey, Magic Up share público, canvas
  Workflows IA e o monitor de erros agendado por cron) até o dono decidir.

## Estado real conferido (09/12/2026)

NAO IMPLEMENTADO. Medido em produção, 5 runs de `deploy-sicoob-functions.yml` hoje (07:05, 13:30, 17:36,
18:14, 18:28), todos `failure` na mesma causa:

```
unexpected create function status 402: {"message":"Max number of functions reached for project",
"error":{"code":"entitlement_required","feature":"function.max_count",
"upgrade_url":"https://supabase.com/dashboard/org/nvitzmpgluwjntwgcwcg/billing"}}
```

Falham ao **criar** (não ao atualizar) exatamente 4 funções da allowlist, todas com uso real:

- `webauthn` — servidor de passkey; `src/components/security/PasskeyManager.tsx` (montado em
  `SecurityDashboardSections.tsx`) chama via `useWebAuthn.ts:79`. A doc `ADM-20` dizia "manter desligado";
  está desatualizada — a implementação real chegou (PLC-48/DOC-13/FE-161) e só falta a vaga.
- `magic-up-public-share` — `magicUpPublicShareService.ts` / `useMagicUpCollaboration.ts`.
- `ai-workflow-step` — canvas "Workflows IA" (ADM-31), `src/services/AiWorkflowRunner.ts:67`; o botão
  "Ativar" roda a versão antiga porque a edge nunca foi criada.
- `error-monitor` — chamada por `dispatch_error_monitor()` (migration `20261206233000`) a cada 10 minutos
  desde 06/12/2026; o `net.http_post` aponta para um endpoint que não existe em produção.

As outras ~98 funções da allowlist são **atualizações** (já ACTIVE) e publicam normalmente a cada run —
não é um problema de código ou de CI, é o teto de função do plano Supabase atual.

## O que falta (auditoria)

Uma das duas, só o dono decide (custo/arquitetura):

1. **Upgrade do plano** na URL acima — libera vaga sem tocar em nada que já está no ar.
2. **Despublicar função ACTIVE comprovadamente obsoleta** para abrir espaço — exige certeza byte a byte
   de que nada a invoca (produto, cron, outra edge) antes de remover; não auditado ainda nesta pendência.

## Camadas afetadas

- `supabase/functions/{webauthn,magic-up-public-share,ai-workflow-step,error-monitor}` (criadas no
  repositório, nunca criadas em produção), `.github/workflows/deploy-sicoob-functions.yml`,
  `scripts/ci/verify-supabase-functions-published.mjs`.

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Login por passkey, compartilhamento público do Magic Up, canvas Workflows IA e o monitor de erros
  agendado ficam indisponíveis em produção até a vaga abrir — sem regressão de código, sem mock.

## Dependencias

- Decisão do dono (opção 1 ou 2 acima).

## Criterio de aceite

- `deploy-sicoob-functions.yml` roda `PUBLICAR` com `0` falhas e as 4 funções respondem em produção.

## Estado final

- NAO INICIADO (depende do dono)
