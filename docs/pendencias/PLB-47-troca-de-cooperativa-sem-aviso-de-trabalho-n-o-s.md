# PLB-47 — Troca de cooperativa sem aviso de trabalho não salvo

- Origem: Início, navegação e ajuda (Plano original, benchmark e backlog)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: rascunho perdido ou gravado no contexto errado.

## Estado real conferido

IMPLEMENTADO (NÃO VERIFICADO em tela real com sessão autenticada)

O portal já tinha portão de saída (`GlobalExitGuard` + `dirty-registry`), mas
ele compara `pathname`: **trocar de unidade não muda a URL**. A tela recarrega
os dados com outro contexto e o rascunho aberto vai embora — ou pior, é gravado
na unidade errada, porque o banco já responde pelo contexto novo enquanto o
formulário ainda tem os dados da unidade anterior.

## O que foi entregue

1. **Registro de trabalho pendente** — `registrarTrabalhoPendente(consulta)` e `haTrabalhoPendenteNoContexto()` em `src/lib/navigation/dirty-registry.ts`. Diferente do registro por rota, este não depende de URL: qualquer tela montada com trabalho aberto se inscreve e o seletor consulta antes de trocar.
2. **Limpeza no logout** — `limparRegistroDeRotas()` zera as inscrições, para o próximo login não ser interrogado pelo trabalho de quem saiu.
3. **Confirmação na troca** — `UnitContextSwitcher` consulta o registro; havendo trabalho, abre o `UnsavedChangesDialog` existente com o texto e o verbo próprios ("Trocar e descartar", não "Sair sem salvar") e o nome da unidade de destino.
4. **Título configurável no diálogo** — nova prop opcional `title` em `UnsavedChangesDialog`, com o valor padrão preservado para os demais usos.
5. **Distinção de verbos** — trocar de **unidade** é ação de contexto e usa "Trocar e descartar"; trocar de **papel** não é oferecido no seletor, que lista apenas vínculos. O usuário não confunde uma coisa com a outra porque papel não aparece ali.

## Camadas afetadas

- `src/lib/navigation/dirty-registry.ts`
- `src/components/sicoob/UnitContextSwitcher.tsx`
- `src/components/common/UnsavedChangesDialog.tsx`
- Testes: `tests/lib/navigation/unit-switch-guard.test.ts`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`
- Tela sem trabalho aberto troca de unidade direto, sem interrogar.
- Com trabalho aberto, a troca só acontece depois da confirmação explícita.
- Cancelar mantém o usuário na unidade atual, com o trabalho intacto.

## Raio de impacto

- O seletor de unidade (SIC-015) passa a perguntar antes de recarregar quando há rascunho aberto.
- `UnsavedChangesDialog` ganha uma prop opcional; todos os usos existentes continuam com o título anterior.

## Dependencias

- SIC-015 (seletor de unidade) — entregue no mesmo período.

## Criterio de aceite

- Com rascunho aberto, escolher outra unidade abre a confirmação antes de trocar.
- Confirmar troca de unidade e descarta o que não foi gravado.
- Cancelar mantém a unidade atual e o trabalho.
- Sem rascunho aberto, a troca é imediata.
- Após logout, nenhuma inscrição sobrevive.

## Verificação executada

- `npx tsc --noEmit -p tsconfig.app.json` — limpo.
- `npx eslint` nos arquivos tocados — 0 erros.
- `npx vitest run tests/lib/navigation tests/lib/sicoob/unit-context.test.ts` — **30/30 verdes** (5 novos).

## NÃO VERIFICADO

- `useScreenDirtyState` passou a alimentar o registro de contexto, então toda tela que já declara estado à rota (o montador de orçamento entre elas) protege também a troca de unidade, sem precisar de código próprio. Telas que ainda não declaram estado à rota continuam sem aviso — mesma política do portão de navegação.
- Sem sessão autenticada, o diálogo não foi visto em tela.

## Estado final

- PRONTO (registro e confirmação prontos; falta cada formulário se inscrever)
