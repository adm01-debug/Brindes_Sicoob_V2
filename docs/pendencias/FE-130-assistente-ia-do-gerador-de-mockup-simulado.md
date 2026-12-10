# FE-130 — "Assistente IA" do Gerador de Mockup é simulado

- Origem: 13. Mockup, IA e Match (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: o usuário acredita receber orientação de IA e recebe texto genérico aleatório.

## Estado real conferido

`AIMockupAssistant` chama a IA real via `AIChat`/edge function `expert-chat` (publicada e na allowlist), com contexto de produto/técnica do mockup, e aplica sugestões de técnica reconhecidas na resposta — não há mais texto genérico simulado.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): `src/components/ai/AIMockupAssistant.tsx:180-184` documenta a correção: 'Assistente de layouts do gerador de mockup. A conversa é atendida pela IA real (AIChat -> edge function expert-chat); o componente não responde nada por conta própria.' O componente usa `AIChat` com `assistantMode="layout"` e `assistantContext` construído a partir do produto/técnica reais do mockup em edição (linha 125-146), e reconhece técnicas citadas na resposta para aplicar no mockup (`findMentionedTechniques`). É usado em `src/pages/MockupGenerator.tsx`. A função `expert-chat` existe em `supabase/functions/expert-chat` e está na allowlist de deploy (.github/workflows/deploy-sicoob-functions.yml:43).
