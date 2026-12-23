# DOC-08 — Estimativa de frete SEDEX/PAC do montador de kits é tabela fixa

- Origem: Tema A — README.md (raiz) e visão geral (Documentação funcional)
- Status auditoria: STUB/MOCK | Prioridade: P2 | Esforco: M
- Impacto no negocio: o cliente recebe valor de frete inventado; risco de margem negativa ou de perder a venda.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

integrar uma cotação real (Correios ou agregador) por CEP de destino, ou deixar claro na tela que é estimativa.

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

- **PRONTO (conferido em codigo).** O criterio de aceite da propria ficha admite as duas saidas, e o codigo
  entrega as duas:
  1. **Tarifa real:** `carriers-for-destination.ts` le transportadoras e tarifas do espelho do Singu
     (`fetchTransportadorasFromEspelho`, `fetchTarifasFromEspelho`, `cotarPorTarifa`); `cotacaoParaOrcamento`
     usa a tarifa real quando existe e zera `assumedReference` (`FreightEstimator.tsx:72-85`).
  2. **Rotulo honesto:** a tabela por peso (`WEIGHT_BANDS` em `freight-estimate.ts:19`) virou **fallback
     declarado**. A UI diz "Estimado pela referencia SP - informe o destino para ajustar"
     (`FreightEstimator.tsx:178-180`), o tooltip explica o fator por UF (`:305`) e o botao de levar ao
     orcamento **nao aparece** sem destino — `destinoParaOrcamento` devolve `null` (`:49-53`) e
     `cotacaoParaOrcamento` descarta `assumedReference` (`:86`). Ou seja, valor de referencia nunca entra no
     orcamento como se fosse cotacao.
- Resta o CEP exato (API paga). Sem CEP, a cotacao real so existe quando a transportadora tem tarifa para a
  UF; para o resto o numero e declaradamente estimado, e isso agora esta dito na tela.
