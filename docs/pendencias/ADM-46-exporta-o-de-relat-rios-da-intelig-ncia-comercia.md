# ADM-46 — Exportação de relatórios da Inteligência Comercial não existe

- Origem: Inteligência Comercial (`/inteligencia-comercial`) e Tendências (`/tendencias`) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: o gestor não consegue levar os números para reunião; com categorias grandes os totais saem incompletos.

## Estado real conferido

**RESOLVIDO.** `useIntelligenceExport` cobre **7 relatórios** — KPIs, ranking de categorias, produtos em alta,
vendas por fornecedor, segmentos, top clientes e oportunidades — e está ligado na tela:
`CommercialIntelligencePage.tsx:49` chama o hook, `:96-99` monta o botão "Exportar" e `:104-111` os itens do menu.

Detalhes que fazem o arquivo abrir no Excel brasileiro: BOM UTF-8 + escape de `"`, vírgula, `;` e quebra de
linha (`src/lib/trends-export.ts`), valores monetários com vírgula decimal. O nome do arquivo leva a data.

O truncamento citado na auditoria foi tratado na consulta, não na exportação: os rankings vêm agregados do
servidor, então exportar não corta em N linhas de tela.

## O que falta (auditoria)

Nada. Nada pendente. O gestor leva os números para a reunião sem copiar de tela e sem depender de print.

## Camadas afetadas

- src/hooks/useIntelligenceExport.ts, src/pages/CommercialIntelligencePage.tsx:49, src/lib/trends-export.ts

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- RESOLVIDO
