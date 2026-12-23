# ADM-21 — Central de segurança da própria conta inacessível para usuários comuns

- Origem: Usuários, papéis e segurança (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: vendedores e gerentes não conseguem ativar 2FA, ver dispositivos nem histórico de login próprios.

## Estado real conferido

**RESOLVIDO.** A Central de Segurança da própria conta deixou de ser órfã: `SecuritySettings` está montado em
`src/pages/MinhaSegurancaPage.tsx`, que tem rota própria em `src/App.tsx:126` — `/seguranca`, **dentro** de
`<ProtectedRoute>`. Qualquer usuário autenticado (vendedor, gerente, não só admin) alcança:

- troca de senha com MFA,
- verificação em duas etapas (`TwoFactorSetup`, `MfaEnrollmentDialog`),
- IPs permitidos e bloqueio geográfico,
- sessões e dispositivos ativos (`ActiveSessionsCard`, `KnownDevicesManager`),
- passkeys (`PasskeyManager`).

Entrega original na PR #503. O `NAO IMPLEMENTADO` que sobrava era resíduo de geração.

## O que falta (auditoria)

Nada. Nada pendente. Vendedor e gerente ativam 2FA e veem os próprios dispositivos e histórico sem depender do admin.

## Camadas afetadas

- src/pages/MinhaSegurancaPage.tsx, src/App.tsx:126

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- RESOLVIDO
