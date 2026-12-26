# ADM-51 — Erros de crédito/limite de IA não traduzidos (Mockup e Magic Up); lote engole falhas

- Origem: Mockup (gerador com IA) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: quando acaba o crédito, o vendedor vê "erro" genérico e tenta de novo, sem entender a causa.

## Estado real conferido

IMPLEMENTADO. As duas metades foram conferidas no código, e a metade do lote ganhou teste nesta rodada.

### Metade 1 — tradução 402/429 (já existia)

`src/lib/ai-error-copy.ts` é o utilitário comum:
`describeAiError(error) -> { title, description, blocksRetry } | null` reconhece 402 e 429 pelo status do
`FunctionsHttpError`, e também pelo `code` no corpo (`credits_exhausted`, `limit_reached`);
`aiErrorMessage(error, fallback)` devolve a tradução já prefixada. Coberto por 10 casos em
`tests/lib/ai-error-copy.test.ts`.

Consumidores:
- `src/hooks/mockup/mockupGenerationService.ts:238-239` — usa `describeAiError` para 402/429 embrulhados
  como "non-2xx" pelo supabase-js.
- `src/hooks/useMagicUpGeneration.ts:260` — `aiErrorMessage`.
- `src/hooks/useMagicUpGeneration.ts:400` — `traduzErroDeIa`.

### Metade 2 — lote lista as áreas que falharam (implementado, antes sem prova)

`generateBatchMockups` acumula `falhas: { areaName, error }[]` e, ao final, mostra
`Não foi possível gerar: <áreas>` preferindo a causa de quota sobre o erro genérico
(`mockupGenerationService.ts:262-290`). Sem nenhum sucesso, lança em vez de devolver resultado vazio.

O buraco era de cobertura: `tests/hooks/mockup/` não existia. Criado
`tests/hooks/mockup/lote-lista-areas-que-falharam.test.ts`, 3/3:
- uma área falha -> a mensagem nomeia só a área que falhou, e o resultado devolve a área boa;
- 402 `credits_exhausted` -> a mensagem fala de crédito e nomeia as duas áreas (não "erro" genérico);
- todas com sucesso -> nenhum alerta.

Prova negativa: removendo o bloco `if (falhas.length > 0)` do serviço, 2 dos 3 casos reprovam. Restaurado.


## O que falta (auditoria)

utilitário comum que mapeie 402/429 para "créditos esgotados" ou "aguarde" e liste as áreas que falharam no lote.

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

- RESOLVIDO — ver `Estado real conferido` acima.

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `RESOLVIDO`, veredito `RESOLVIDO`.
