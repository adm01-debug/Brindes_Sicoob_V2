# EDG-42 — Auditoria de órfãos: botão "Executar agora" sempre falha

- Origem: Saúde / monitoramento (Edge Functions e integrações)
- Status auditoria: RESOLVIDO — autorizacao mista ja implementada | Prioridade: P2 | Esforco: P
- Impacto no negocio: registros sem dono não são detectados nem sob demanda.

## Estado real conferido

**RESOLVIDO — o botao funciona nos dois caminhos.** `supabase/functions/ownership-audit/index.ts:32-36`
implementa autorizacao mista: `requireInternalService(req)` aceita o cron (`pg_net`) pelo segredo interno, e
se ele nao bater cai em `authorize(req, { requireRole: "dev", enforceServerSide: true })` para o botao
"Executar auditoria agora" (`OwnershipAuditAdminPage.tsx:434`). Antes so o segredo era aceito, e por isso a
UI sempre falhava. O papel exigido e `dev`, nao `supervisor`.

## O que falta (auditoria)

**Nada.**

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

- RESOLVIDO: cron por segredo e UI por JWT de dev (ownership-audit/index.ts:32-36).

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `RESOLVIDO`, veredito `RESOLVIDO`.
