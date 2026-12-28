# PLA-T061 — Templates, favoritos e coleções

- Origem: Fase 7 — Catálogo, kits e recompra (Plano de encerramento (100 etapas))
- Status auditoria: PARCIAL | Prioridade: P3 | Esforco: P
- Impacto no negocio: template velho pode gerar orçamento com produto descontinuado.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

versionar conteúdo e tratar itens removidos ou alterados.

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

## Fechamento em 26/12/2026

- **RESOLVIDO.** O kit agora tem trilha de versões e registra o item que saiu.
- `supabase/migrations/20261227120000_pla_t061_versionamento_de_kits.sql` cria
  `kit_template_versions` (fotografia imutável do kit a cada gravação, com preço) e
  `kit_template_item_changes` (`entrou` / `saiu` / `quantidade` / `preco`, com o valor anterior
  e o novo). RLS ligada, leitura para `authenticated`, **sem política de escrita**: a trilha só
  recebe linha pelo trigger `trg_kit_templates_versiona`, nunca pelo cliente.
- Nada é apagado fisicamente: o item removido continua na versão anterior, então um orçamento
  antigo pode ser explicado depois.
- Prova: `scripts/qa/simular-versionamento-kits.py` — **12 casos, APROVADO** em PostgreSQL
  descartável: criar gera v1, editar gera v2 com o preço antigo preservado, saída/entrada/
  quantidade/preço registrados certos, e mudar campo que não é conteúdo não cria versão.
