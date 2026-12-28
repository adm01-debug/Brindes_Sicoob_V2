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

## Achado de 23/12: o arquivamento foi implementado

O "Estado final" anterior dizia que o arquivamento estava pendente porque
`KitLibraryPage.tsx:319-321` e `useCustomKitPersistence.ts:112-120` excluiam o registro
fisicamente. Conferido no codigo atual: **ja nao excluem.**

- `src/hooks/useCustomKitPersistence.ts:137-171` — `archiveMutation` grava
  `status = 'archived'` (ou `'ready'` ao restaurar) em vez de apagar.
- `src/lib/kit-builder/status.ts:13` — `CUSTOM_KIT_STATUS.ARCHIVED`.
- `src/pages/KitLibraryPage.tsx:144` — acao de arquivar no card.
- `src/pages/KitLibraryPage.tsx:583` e `:587` — arquivar e restaurar ligados.
- `src/pages/KitLibraryPage.tsx:685` — aba "Arquivados" na biblioteca.
- `src/pages/KitLibraryPage.tsx:433-436` — kits arquivados saem da lista principal.
- `src/pages/KitLibraryPage.tsx:252` — a tela explica: "Kits arquivados saem da
  biblioteca sem serem apagados."

`deleteMutation` ainda existe no hook (`:118-123`) com `isDeleting`, mas nao e chamado
pela biblioteca — foi mantido para exclusao definitiva. Verificado por
`grep -rn "deleteKit\|deleteMutation" src/`: nenhuma ocorrencia fora do proprio hook
na biblioteca de kits.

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

- PRONTO — salvar kit grava status valido E o arquivamento existe ponta a ponta (acao, hook, aba e restauracao). Ver "Achado de 23/12".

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
