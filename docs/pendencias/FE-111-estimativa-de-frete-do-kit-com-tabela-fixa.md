# FE-111 — Estimativa de frete do kit com tabela fixa

- Origem: 11. Kits (Frontend núcleo)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: M
- Impacto no negocio: o frete apresentado ao cliente pode estar muito diferente do real.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

integração com transportadora ou Correios por CEP (depende de credencial; há conectores Melhor Envio/Rodonaves no ecossistema).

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

- **PRONTO (mesmo item do DOC-08, conferido em codigo).** Esta ficha e o mesmo problema do DOC-08 visto
  pelo frontend de kits; o codigo e o mesmo `FreightEstimator` do montador.
- O frete deixou de ser so tabela fixa: `carriers-for-destination.ts` busca transportadoras e tarifas do
  espelho do Singu (`fetchTransportadorasFromEspelho`, `fetchTarifasFromEspelho`) e `cotacaoParaOrcamento`
  usa a tarifa real quando existe (`FreightEstimator.tsx:72-85`).
- A tabela por peso permanece apenas como **fallback declarado**: a tela escreve "Estimado pela referencia
  SP - informe o destino para ajustar" (`:178-180`), o tooltip explica o fator por UF (`:305`) e o valor de
  referencia **nao** pode ser levado ao orcamento sem destino (`destinoParaOrcamento` devolve `null`, `:49-53`;
  `cotacaoParaOrcamento` descarta `assumedReference`, `:86`).
- **O que resta e decisao de custo, nao codigo:** cotacao por CEP exato exige API paga (Melhor Envio/Correios).
  Ver "Proximos passos".

