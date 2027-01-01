# FE-190 — Navegador Dropbox depende de token, só lista e não está no menu

- Origem: 19. Outros módulos (Frontend núcleo)
- Status auditoria: BLOQUEADA_EXTERNA | Prioridade: P3 | Esforco: M
- Impacto no negocio: as artes dos clientes continuam fora do portal.

## Estado real conferido

PARCIAL em 31/12/2026: a tela está no menu (grupo Ferramentas) para `supervisor` e `dev`, lista só a pasta
liberada no servidor, abre o arquivo em nova aba, carrega pastas grandes por partes e avisa quem não tem acesso
(ver EDG-35).

## O que falta (auditoria)

as credenciais e a pasta (dependem do dono) e o vínculo com mockups e pedidos.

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

- PARCIAL: navegação e abertura de arquivo prontas; credenciais, pasta e vínculo com mockups e pedidos seguem pendentes.
