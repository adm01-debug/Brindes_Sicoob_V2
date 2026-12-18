# FE-110 — Salvar kit completo grava status inválido; ciclo de vida do kit não implementado

- Origem: 11. Kits (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: P
- Impacto no negocio: o vendedor recebe erro ao salvar um kit pronto e não consegue organizar kits por estágio.

## Estado real conferido

PRONTO (verificado em main e877d0c58).

- `custom-kit-payload.ts` grava um kit v?lido como `status:'ready'` e inv?lido como `draft`; a doc interna do arquivo explica que o banco s? aceita ('draft','ready','shared','archived') e que gravar `complete` fazia o salvamento falhar (`Invalid kit status`).
- Migration `20260414193435` cria `validate_status_fields()` que, para `custom_kits`, valida `NEW.status IN ('draft','ready','shared','archived')` (banco).
- `status.ts` define os 4 status can?nicos.
- `shared` ? derivado de `kit_share_tokens`: `useKitShare.generateShareLink()` cria token `active` (status derivado); `revokeShareLink()` marca `revoked`. `KitTemplatesMetricsPage` conta tokens active/revoked/viewed. Nenhuma UI grava `status:'shared'` direto no kit (derivado via token ? n?o ? gap).
- Migrations `20260417002650` e `20260414193435` tamb?m validam `quotes` e `orders`.

## O que falta (auditoria)

Nada. Os tres itens foram feitos: `ready` ja era gravado, `shared` e derivado do token de
compartilhamento e o arquivamento existe ponta a ponta — ver "Estado final".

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

- PARCIAL em main e877d0c58 (salvar kit grava status valido e ciclo de status correto); arquivamento AINDA pendente: KitLibraryPage.tsx:319-321 e useCustomKitPersistence.ts:112-120 excluem fisicamente o registro; sem action de arquivar em src (`archived` so como enum/rotulo/comentario)

- **RESOLVIDO (remedido em 18/12/2026).** O residuo de arquivamento tambem foi fechado. O caminho existe
  inteiro, nao so o enum:

| peca | onde |
| --- | --- |
| botao "Arquivar" no card do kit | `src/components/kit-library/KitCard.tsx:42,70,146` |
| acao da biblioteca | `src/pages/KitLibraryPage.tsx:84,144,583` (`archive: (kit) => void archiveKit(kit.id, true)`) |
| gravacao no banco | `src/hooks/useCustomKitPersistence.ts:140-162` — `update({ status: ARCHIVED, is_pinned: false })` com `eq('user_id', user.id)` |
| aba "Arquivados" | `src/pages/KitLibraryPage.tsx:683-686, 726-728` (so aparece quando ha kit arquivado) |
| lista de arquivados | `src/pages/KitLibraryPage.tsx:436-438` (`myKits.filter(kit => kit.status === 'archived')`) |
| botao "Restaurar" | `src/pages/KitLibraryPage.tsx:240-273, 586-588` — volta o kit para `ready` |
| estado vazio | `ArchivedKitsTab`, `src/pages/KitLibraryPage.tsx:247-254` |

- A exclusao fisica continua existindo, mas agora como a opcao *extra* ("Excluir", com dialogo de
  confirmacao em `KitLibraryPage.tsx:744-760`), nao como unica saida. O arquivar tambem desafixa o kit
  (`is_pinned: false`), senao um kit arquivado continuaria preso no topo da biblioteca.
