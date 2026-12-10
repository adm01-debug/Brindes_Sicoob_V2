# DOC-12 — BI mostra dados simulados quando falta histórico real

- Origem: Tema A — README.md (raiz) e visão geral (Documentação funcional)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: M
- Impacto no negocio: decisão comercial tomada com números inventados.

## Estado real conferido

useClientSeasonality.ts substituiu o fallback de mock (getMockSeasonality) por estado vazio explícito (hasEnoughData:false) quando monthsCovered<3 para clientes reais; o conjunto simulado só é usado para o cliente de demonstração (isDemoClient), sinalizado na UI por um banner 'Modo Demonstração' visível só para ele (BusinessIntelligencePage.tsx:243-260).

## O que falta (auditoria)

nada.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/hooks/bi/useClientSeasonality.ts:271-327 documenta e implementa a correção: comentário explícito nas linhas 272-278 ('Antes... menos de 3 meses de histórico devolvia getMockSeasonality()... Agora a amostra curta devolve o que existe, vazio e marcado com hasEnoughData:false; simulado é só o cliente de demonstração'). O mock só é usado quando isDemoClient(clientId) é verdadeiro (linha 433, 283-298), e BusinessIntelligencePage.tsx:243-260 exibe um banner 'Modo Demonstração' só para esse cliente fictício.
