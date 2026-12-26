# FE-121 — Recursos do simulador antigo (cenários A×B, nicho, upsell) desligados

**Status:** PRONTO
**Prioridade:** P2
**Camada:** frontend

## Auditoria original

"sugestões de 'leve mais e pague menos por unidade' não aparecem". Ação:
"avaliar e portar para o `SimuladorWizard` (upsell e cenários), depois remover o
resto".

## Os três recursos estão no wizard, ligados de ponta a ponta

O próprio `SimuladorWizard` é o registro dos passos
(`src/pages/SimuladorWizard.tsx:184-191`), e cada recurso tem seu passo:

### Upsell ("leve mais e pague menos por unidade")

- `src/pages/SimuladorWizard.tsx:16,188` — `StepSpecs` é o passo `specs`;
- `src/components/simulator/wizard/StepSpecs.tsx:33-34` — monta
  `<UpsellSuggestions>` (não é import morto);
- `src/components/simulator/wizard/UpsellSuggestions.tsx:10,104` — renderiza
  `<UpsellPlusPlus>`;
- `src/components/pricing/simulator/upsell/UpsellPlusPlus.tsx` — a UI, que
  consome `generateSuggestions` do `upsell-engine`.

### Cenários A×B

- `src/pages/SimuladorWizard.tsx:17,189` — `StepComparison` é o passo
  `comparison`;
- `src/components/simulator/wizard/StepComparison.tsx:107-109` — usa
  `useScenarioComparison` e renderiza `<ScenarioComparePanel scenarioA scenarioB
  onSave={saveAsScenario} onClear={clearScenario} />`, com o painel reaproveitado
  também no `ConfirmedComparison` (`:116`);
- `src/hooks/simulator/useScenarioComparison.ts` — estado dos dois cenários.

### Nicho

Já foi **tratado e decidido**: `NicheRecommendationBadge`, `ScenarioComparison`
(versão antiga) e mais 5 componentes do simulador heurístico foram removidos em
`560062a49` (DOC-24, PR #886), depois de verificado por caminho absoluto e
relativo que o cluster não tinha importador fora de si mesmo. A decisão
registrada foi que o wizard vivo cobre o risco de negócio de forma mais forte
(preço desatualizado trava Gerar Orçamento, em vez de só avisar).

"Nicho" como segmento de cliente continua vivo, mas noutro lugar e pela fonte
certa: `src/hooks/bi/useClientVsIndustry.ts` no BI.

## Conclusão

Nada a portar — os três recursos já estão no wizard ou já foram decididos e
removidos com evidência. A ficha estava desatualizada.

## Verificação

`npx vitest run tests/components/simulator tests/hooks/simulator`
→ 5 arquivos, 25 testes passando (inclui
`tests/components/simulator/ScenarioComparePanel.test.tsx` e
`UpsellPlusPlus.test.ts`).
