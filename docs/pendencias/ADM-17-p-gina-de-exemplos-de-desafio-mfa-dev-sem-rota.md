# ADM-17 — Página de exemplos de desafio MFA (dev) sem rota

- Origem: Painel admin, navegação e rotas (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: baixo, é documentação técnica.

## Estado real conferido

**RESOLVIDO como decisão de não publicar.** A página de exemplos de desafio MFA é demonstração de payloads
inválidos propositais ("a edge vai rejeitar a chamada") e **não** é tela de negócio. A decisão registrada foi
`NAO PUBLICAR` — e ela foi cumprida: a página continua fora da navegação de negócio e só é alcançável pelo
registro de rotas de admin (`src/routes/config/admin.ts:151`), atrás do guard de admin.

Os fluxos reais (`McpTab`, `IssueMcpKeyForm`, `UpdateMcpKeyDialog`, `RotateMcpKeyDialog`) existem e são usados
em `/admin/seguranca/chaves`. Expor a demonstração na UI de negócio seria ruído para o usuário.

## O que falta (auditoria)

Nada. Nada pendente. A ficha pedia 'rota ou remoção'; a rota de admin existe, o conteúdo é documentação técnica e o fluxo real está publicado em separado.

## Camadas afetadas

- src/pages/admin/DevChallengeExamplesPage.tsx, src/routes/config/admin.ts:151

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
