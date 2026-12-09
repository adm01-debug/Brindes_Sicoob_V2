# DOC-05 — Restrição por IP/geolocalização: validação no cliente, depois do login, e liberando em caso de falha

- Origem: Tema A — README.md (raiz) e visão geral (Documentação funcional)
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: M
- Impacto no negocio: a restrição dá falsa sensação de segurança; um acesso de IP não autorizado não é barrado de fato.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

aplicar a regra no servidor (hook de Auth, ou verificação em RLS/edge na emissão e renovação do token), mudar para fail-closed quando a regra estiver ativa e testar.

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

- PARCIAL (09/12/2026): a decisão já mora no servidor (`verificar_acesso_por_ip`, migration 20261204142300, aplicada). O front deixou de obter o IP por api.ipify.org/ipapi.co (bloqueados pela CSP, o que fazia o login liberar sem consultar o servidor): usa a edge `get-visitor-info` (`src/lib/visitorInfo.ts`) e o `validate-access` é chamado mesmo sem IP, sem receber IP do cliente. Pendente: publicar `get-visitor-info` (404 em produção até o dispatch `PUBLICAR`) e fazer `validate-access` ignorar `body.ip`.
