# ADM-49 — Templates de mockup (salvar e reaplicar configuração)

- Origem: Mockup (gerador com IA) (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: o vendedor refaz posição e tamanho do logo a cada produto ou cliente recorrente.

## Estado real conferido

MockupTemplateMenu está montado no cabeçalho das abas de MockupGenerator.tsx (linha 274), salvando e reaplicando personalizationAreas (posição/tamanho do logo) via useMockupTemplates, que persiste na tabela mockup_templates.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/pages/MockupGenerator.tsx:22,274-275 importa e renderiza MockupTemplateMenu(currentAreas=mg.personalizationAreas, onApply=mg.setPersonalizationAreas). src/hooks/useMockupTemplates.ts:72,88,98,104 persiste na tabela mockup_templates (select/insert/delete/update).
