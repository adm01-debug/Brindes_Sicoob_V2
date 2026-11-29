# ADM-26 — CMS: abas SEO, Visual e Seções sem efeito no site

- Origem: CMS e Marketing (Admin, BI e IA)
- Status auditoria: ORFA | Prioridade: P2 | Esforco: M
- Impacto no negocio: o marketing edita SEO, cores e seções e nada aparece; o Google Analytics configurado não é carregado.

## Estado real conferido

NAO IMPLEMENTADO, dependencia clara: `seo_global` e `visual_identity` sao gravados por `AdminCMSPage.tsx` e nao sao lidos por nenhum componente do site (unica ocorrencia no repo e a propria pagina de admin). Aplicar exige tocar no app inteiro (meta tags, tema, Google Analytics) - nao e bug, e funcionalidade a construir.

NAO IMPLEMENTADO

## O que falta (auditoria)

aplicar `seo_global` e `visual_identity` no app (meta tags, GA, tema) e renderizar as seções.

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
