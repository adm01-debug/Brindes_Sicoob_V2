# ADM-53 — Colaboração no Magic Up (comentários, link público, reações)

- Origem: Magic Up (Admin, BI e IA)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: G
- Impacto no negocio: a aprovação de criativos com o cliente ou o marketing acontece fora do portal.

## Estado real conferido

**IMPLEMENTADO — por outro agente, sem que a auditoria soubesse.** A ficha dizia
"decidir construir ou remover"; a decisão já foi tomada e executada. A pergunta
ficou órfã em `docs/execucao/decisoes_pendentes.md` item 9 até a PLC-55.

As três peças estão completas e ligadas na UI:

| Peça | Código | Ligada em |
| --- | --- | --- |
| Comentários | `useMagicUpFeedback` (`magic_up_comments`: list, insert, delete) | `MagicUpFeedbackPanel.tsx:297` |
| Reações | `useMagicUpFeedback` (`magic_up_reactions`: insert/delete por usuário) | mesmo painel |
| Link público rastreável | `useGenerationShares` + `magicUpCollaborationService` (`magic_up_public_shares`) | `MagicUpShareDialog.tsx:75,117`; rota `/magic-up-publico/:token` em `src/routes/config/public.ts:69` |

O link público tem revogação, expiração em dias, controle de download e de
comentários — não é um token solto.

## Verificado

```
npx vitest run tests/components/magic-up tests/lib/magic-up \
  tests/components/pages/MagicUp.test.tsx tests/hooks/useMagicUpGeneration-onda5.test.tsx
-> 8 arquivos / 439 testes verdes

grep -rn 'useMagicUpFeedback\|useGenerationShares' src/ -> 2 componentes consumindo
grep -n 'magic-up-publico' src/routes/config/public.ts -> :69
```

**NÃO VERIFICADO:** o comportamento em produção (criar link, comentar de outro
login, revogar) não foi exercitado contra o Supabase real — só a suíte automatizada.

## Estado final

- PRONTO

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
