# FE-016 — Páginas existentes em `src/pages` sem rota

- Origem: 1. Rotas e navegação (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: a experiência de aprovação do cliente fica abaixo do que foi construído, e há duas implementações para manter.

## Estado real conferido

QAPage não está mais órfã (rota /admin/qa/laboratorio em dev.ts:59-62, item na sidebar devOnly) e seu conteúdo foi reescrito para ser um laboratório de testes de infraestrutura de dev, sem duplicar a experiência pública de aprovação. A página pública canônica (QuoteApprovalPage) já está definida e é a única usada nas 3 rotas públicas de aprovação (public.ts:46,50,78).

## O que falta (auditoria)

nada.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/routes/config/dev.ts:59-62 registra /admin/qa/laboratorio → src/pages/QAPage.tsx, e esse item está no menu (SidebarReorganized.tsx:349, 'Laboratório de QA', devOnly). QAPage.tsx hoje (linhas 1-40) é um laboratório de testes do dev-infra-gate (teste de viewport/debounce), não mais uma implementação paralela de aprovação pública — não há mais duplicidade com a experiência de aprovação do cliente. A página pública canônica de aprovação é QuoteApprovalPage, registrada 3x em src/routes/config/public.ts:46,50,78.
