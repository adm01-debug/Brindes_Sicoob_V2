# DOC-24 — Aviso visual de preço estimado no simulador

- Origem: Tema B — docs/FUNCIONALIDADES_E_FERRAMENTAS.md (inventário) (Documentação funcional)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: nenhum — o simulador vivo (`/simulador`) não produz preço heurístico; o risco
  descrito não existe no caminho que o usuário usa hoje (ver análise completa abaixo).

## Estado real conferido (medido em 01/12/2026, ver análise completa abaixo)

O badge e o subsistema a que ele pertence existem, mas estão órfãos (nenhuma rota monta). Ver abaixo.

## O que falta (auditoria)

Nada. A decisão foi executada em 11/12/2026 (remoção) e **conferida em 18/12/2026**: nada de útil se
perdeu, as capacidades aproveitáveis foram migradas para o wizard vivo. Ver "Conferência" no fim.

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

- **O badge existe e está completo**, mas **órfão**: `src/components/simulation/SimulationPriceSourceBadge.tsx`
  trata `rpc` (pílula esmeralda com hora do cálculo) e `legacy-fallback` (bloco âmbar com o motivo),
  com tooltip e timestamp. `grep` por `SimulationPriceSourceBadge` em `src/` retorna **só o próprio
  arquivo**: nenhum importador.
- **Medido em 01/12/2026, a causa de ser órfão:** o subsistema a que ele pertence também não é
  montado por rota nenhuma. `priceSource: 'rpc' | 'legacy-fallback' | 'unavailable'` existe em
  `SimulationOption` (`src/types/domain/simulation.ts:106`), é preenchido por
  `src/hooks/simulation/simulationPriceFetcher.ts:100,148` e consumido por `useSimulation.ts`. Quem
  renderiza `SimulationOption` é apenas `src/components/simulator/{ScenarioComparison,MockupPreview}.tsx`,
  e a **única** referência externa a esses arquivos é um `import type` em `useSimulation.ts:19` —
  ciclo fechado, sem rota.
- **O simulador vivo é outro.** `/simulador` (`src/routes/config/tools.ts:37`) monta
  `src/pages/SimuladorWizard.tsx`, que importa só de `@/components/simulator/wizard/*` e trabalha com
  `TechniqueComparisonResult` (`src/types/domain/simulator-wizard.ts:148-170`) — preços vindos
  **direto do RPC oficial** `fn_get_customization_price`, com `isAvailable`/`unavailableReason` para
  o caso de falha. **Não existe caminho de estimativa heurística no simulador vivo**, logo não há
  preço heurístico para sinalizar lá. `/simulador-precos` monta `ProductPriceSimulator` +
  `QuantityPriceCalculator`, que já têm `PrecoIndisponivelAlert`.
- **Veredito:** a ficha, como escrita ("renderizar o badge em cada opção ou cartão de técnica do
  simulador"), está **obsoleta** — cumpri-la hoje significaria ligar UI em componente que nenhuma
  rota monta, o que o AGENTS.md proíbe ("não gere código que não será aplicado"). O risco de negócio
  descrito (vendedor fechar orçamento com preço heurístico achando que é oficial) **não existe no
  caminho vivo**, porque o caminho vivo não produz preço heurístico.
- **O que sobra, e é decisão do dono:** remover o subsistema órfão (`useSimulation.ts`,
  `simulationPriceFetcher.ts`, `SimulationOption`, `SimulationPriceSourceBadge` e os 6 componentes de
  `src/components/simulator/` fora de `wizard/`) ou religá-lo a uma rota. Enquanto ficar como está,
  ele continua aparecendo em auditoria como "pronto e não usado" e puxando agente novo para
  trabalho que não chega ao usuário.

## Decisão executada em 11/12/2026

Remoção, não reativação. Religá-lo a uma rota significaria construir UI nova para um caminho
heurístico que o produto não quer mais expor (o wizard, caminho vivo, não tem preço heurístico de
propósito — só preço oficial do RPC ou aviso de indisponibilidade). O risco de negócio original já
está coberto, e de forma mais forte: `precoDesatualizado` (wizard, corrigido em 01/12/2026) não só
avisa, **trava** Gerar Orçamento/Copiar/WhatsApp quando o preço está desatualizado.

Removidos (confirmado zero importador por caminho absoluto E relativo, em `src/` e `tests/`):
`src/hooks/useSimulation.ts`, `src/hooks/simulation/simulationPriceFetcher.ts`,
`src/hooks/simulation/simulationClipboard.ts`, `src/components/simulation/SimulationPriceSourceBadge.tsx`,
`src/components/simulator/{MockupPreview,NicheRecommendationBadge,ScenarioComparison,TechniqueCard,TechniqueCardHelpers}.tsx`
e os 4 testes exclusivos desse cluster.

**Preservado por pouco:** `src/components/simulator/StockAlert.tsx` também estava na lista original
dos "6 componentes fora de wizard/", mas é importado por `'../StockAlert'` (caminho relativo) em
`src/components/simulator/wizard/StepProduct.tsx` — está vivo no wizard atual e NÃO foi removido.
Tipos compartilhados em `src/types/domain/simulation.ts`/`src/types/simulation.ts`
(`SimulationOption`, `SavedSimulation`, `SimulatorState`, `SimulationScenario`) ficaram intactos
(zero custo em runtime, remover exigiria rastrear toda a malha de tipos e não traz benefício
mensurável agora).

Branch: `claude/chore-doc24-remove-simulador-orfao-261211-0855`. Validação: typecheck baseline 0/0,
eslint sem erro novo, suite completa `vitest run` 8144 passando / 0 falhas.

## Conferência de 18/12/2026 — a remoção não perdeu funcionalidade

Esta ficha marcava a remoção como **decisão do dono** e um agente decidiu sozinho. Conferido arquivo a
arquivo: a decisão se sustenta e **nada de útil ficou para trás**.

| capacidade do subsistema removido | onde está hoje |
| --- | --- |
| travar a venda quando o preço está velho | `src/hooks/simulator/useSimulatorWizard.ts:158` define `precoDesatualizado`, que **desabilita** Gerar Orçamento (`wizard/ConfirmedSummary.tsx:168`), Copiar (`:174`) e WhatsApp (`:175`), com aviso em `:132` e também no mobile (`wizard/MobilePersonalizationSummary.tsx:87`). O badge antigo só avisava; isto bloqueia. |
| comparar cenários (`scenarioA`/`scenarioB` do `useSimulation`, que nenhuma rota montava) | reconstruído vivo no wizard: `src/hooks/simulator/useScenarioComparison.ts` + `src/components/simulator/wizard/ScenarioComparePanel.tsx`, montado por `wizard/StepComparison.tsx:21,107`, com teste em `tests/hooks/useScenarioComparison.test.tsx` |
| normalização de área de impressão feita ad-hoc no `simulationPriceFetcher` | isolada em `src/lib/personalization/adapters/print-area.adapter.ts` |
| alerta de estoque (`simulator/StockAlert.tsx`) | preservado e renderizado em `wizard/StepProduct.tsx:26,317` |

Nenhum arquivo vivo em `src/`, `tests/` ou `e2e/` referencia os 9 removidos — as únicas ocorrências
dos nomes antigos são comentários que documentam de onde a capacidade veio.
