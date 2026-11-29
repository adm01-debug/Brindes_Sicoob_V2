# ADM-17 — Página de exemplos de desafio MFA (dev) sem rota

- Origem: Painel admin, navegação e rotas (Admin, BI e IA)
- Status auditoria: ORFA | Prioridade: P3 | Esforco: P
- Impacto no negocio: baixo, é documentação técnica.

## Estado real conferido

DECISAO: NAO PUBLICAR. `DevChallengeExamplesPage` (439 linhas) e demo de payloads invalidos propositais ("a edge function vai rejeitar a chamada") e nao tem referencia externa. Os fluxos reais (`McpTab`, `IssueMcpKeyForm`, `UpdateMcpKeyDialog`, `RotateMcpKeyDialog`) ja existem e sao usados. Publicar seria expor tela de teste na UI de negocio.

NAO IMPLEMENTADO

## O que falta (auditoria)

rota ou remoção.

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
