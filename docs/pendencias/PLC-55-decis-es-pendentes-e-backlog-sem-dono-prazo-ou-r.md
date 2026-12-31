# PLC-55 — Decisões pendentes e backlog sem dono, prazo ou rastreio

- Origem: F. Funcionalidades órfãs, stubs e decisões de escopo (Planos de melhorias e correções)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: P
- Impacto no negocio: as pendências de negócio não andam porque ninguém foi formalmente cobrado.

## Estado real conferido

`docs/execucao/decisoes_pendentes.md` listava 14 assuntos sem dono, sem prazo e com
cabeçalho de 22/09/2026 — três meses sem revisão. Nada andava porque nada era cobrável.

Ao conferir item por item, **três já estavam resolvidos e a página não sabia**:

- **Item 9 ("Magic Up" — terminar ou remover?):** já foi terminado por outro agente.
  `src/pages/MagicUp.tsx`, 21 componentes em `src/components/magic-up/`, 4 hooks
  `useMagicUp*`, página pública `MagicUpPublicSharePage.tsx` e 5 tabelas
  (`magic_up_campaigns`, `magic_up_generations`, `magic_up_comments`,
  `magic_up_reactions`, `magic_up_public_shares`). Se alguém tivesse lido a página
  e decidido "remover", apagaria feature em produção.
- **Item 6 (`whitelabel-comparison.ts` é código morto?):** não é —
  `src/components/compare/ExportComparisonButton.tsx:11` o importa.
- **Item 1 (sync Bitrix24):** fechado em 21/12/2026 pela PLC-42.

## Entrega

`docs/execucao/decisoes_pendentes.md` reescrito:

| Antes | Depois |
|---|---|
| 14 seções, zero prazo | **Painel** de donos + tabela de **10 itens abertos** com dono, prazo e estado |
| Nada marcado como fechado | Tabela de **4 itens fechados** com a evidência de por quê |
| Cabeçalho de 22/09/2026 | Cabeçalho de 24/12/2026 e instrução de revisar prazo vencido toda segunda |

O texto original de cada item foi **preservado** abaixo da tabela, como registro
histórico — nada foi reescrito por cima da decisão de quem escreveu.

## Critério de aceite

Todo item aberto tem dono, prazo e estado; todo item fechado tem evidência.

## Verificado

```
grep -rln 'magic_up' src/ -> MagicUp.tsx, MagicUpPublicSharePage.tsx, 21 componentes, 4 hooks
grep -n 'from.*whitelabel-comparison' src/ -> ExportComparisonButton.tsx:11
grep -rhoE 'magic_up_[a-z_]+' supabase/migrations/ -> 5 tabelas
```

**NÃO VERIFICADO:** se os 10 itens abertos ainda correspondem ao estado de produção —
boa parte depende de acesso administrativo ao banco, que esta sessão não tem. Os
prazos são estimativa de engenharia, não compromisso medido.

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
