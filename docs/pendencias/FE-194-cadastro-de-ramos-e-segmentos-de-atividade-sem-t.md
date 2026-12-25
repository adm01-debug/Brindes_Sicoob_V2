# FE-194 — Cadastro de ramos e segmentos de atividade sem tela

- Origem: 19. Outros módulos (Frontend núcleo)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: a taxonomia de público só muda por banco.

## Estado real conferido

CONFERIDO NO CODIGO

## O que falta (auditoria)

uma tela de manutenção da taxonomia, que hoje alimenta o filtro "Ramos/Segmentos".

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

- **PRONTO (23/12/2026).** A tela de manutencao da taxonomia existe e esta ligada; o indice estava errado.

| Peca | Onde |
|---|---|
| Gerenciador | `src/components/admin/ramos-segmentos-manager/` (9 arquivos: hook, mutations, dialogs de ramo e segmento, grid, toolbar, estado vazio, skeleton) |
| Aba | `src/pages/admin/AdminCadastrosPage.tsx:36` (`ramos` em `VALID_TABS`), `:98` (`TabsTrigger`), `:128-132` (`<RamosSegmentosManager />`) |
| Menu | `SidebarReorganized.tsx:334` — `Ramos e segmentos` -> `/admin/cadastros?tab=ramos` |

Nota de honestidade: eu comecei criando a rota `/admin/taxonomia` e um segundo item de menu antes de achar a
aba. Revertido — o menu ja apontava para o lugar certo, criar outro item so duplicaria a porta de entrada.
O comentario de `AdminCadastrosPage.tsx` confirma que a aba e a rota oficial.
