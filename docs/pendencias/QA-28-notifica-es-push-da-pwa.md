# QA-28 — Notificações push da PWA

- Origem: F. PWA (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: M
- Impacto no negocio: gestores não recebem aviso de aprovação pendente fora do navegador aberto.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

inscrição, backend de envio e ícones.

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


---

## Fechamento (auditoria 2026-12-24)

A ficha dizia `NAO IMPLEMENTADO` com uma lista de tres itens. Os tres existem, ligados ponta a ponta.
Varrer o repositorio antes de tratar a ficha como verdade evitou reescrever algo que ja funcionava.

| Item da ficha | Onde esta |
|---|---|
| Inscricao (pedir permissao, `PushManager.subscribe`, salvar no banco) | `src/lib/push-subscription.ts` (7.042 bytes), exposto por `src/hooks/usePushNotifications.tsx`, consumido por `src/hooks/useNotifications.ts:13,36` |
| Tela para o usuario ligar/desligar | `src/components/security/PushNotificationSettings.tsx`, montado em `SecurityDashboardSections.tsx:694` |
| Backend de envio | `supabase/functions/_shared/web-push.ts` (WebCrypto puro: HMAC-SHA256 para o VAPID, ECDH P-256 + HKDF + AES-GCM para o payload), chamado por `send-notification` e `process-queue` |
| Service worker tratando `push` | `public/sw.js:162` |
| Icones (`manifest` exige 192 e 512) | `public/icon-192.png`, `public/icon-512.png` (+ variantes maskable) |

Testes: `tests/lib/push-subscription.test.ts`, `tests/lib/web-push.test.ts` (prova o VAPID e a
criptografia contra vetores) e `tests/scenarios/push-subscriptions-initplan.scenario.mjs`.

### Correcao de documentacao

`docs/secrets.md` atribuia `VAPID_SUBJECT` so a `send-notification`, mas `process-queue/index.ts:87`
tambem o le. Linha corrigida para as duas funcoes.

### O que NAO foi verificado

Se as tres variaveis VAPID estao configuradas no projeto de producao. Sem elas o push nao e enviado e a
entrega sai como `skipped`; a notificacao continua em `workspace_notifications`, ou seja, nada se perde
— so nao chega ao celular. O codigo faz essa degradacao de proposito (`send-notification/index.ts:226`).
