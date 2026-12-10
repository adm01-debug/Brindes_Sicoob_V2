# SIC-011 — Vocabulário legado de papéis em código e RLS vivos

- Origem: 2. Usuários e papéis (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: filtros e permissões silenciosamente sem efeito.

## Estado real conferido

A migration supabase/migrations/20261126160000_sicoob_escopo_gerente_papeis_reais.sql reescreve as policies de RLS para provar o papel pelos helpers oficiais (is_gerente_pa, is_gestor_compras, has_role) e pelo vínculo via current_user_pa_id()/current_user_cooperativa_id(), em vez do vocabulário antigo gestor_pa/gestor_singular em profiles.role. O commit b5b924a58 'fix: escopo gerencial usa o papel real e o vinculo de PA (SIC-011) (#465)' confirma o fechamento, e src/services/sicoob/userService.ts:16-27 já traduz o vocabulário de tela (gestor_pa/gestor_singular) para os valores reais do enum app_role antes de gravar em user_roles.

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
- FECHADO/RESOLVIDO em 2026-12-10 (triagem automatizada dos itens P2/P3 restantes, verificado por leitura de codigo e grep): A migration supabase/migrations/20261126160000_sicoob_escopo_gerente_papeis_reais.sql reescreve as policies de RLS para provar o papel pelos helpers oficiais (is_gerente_pa, is_gestor_compras, has_role) e pelo vínculo via current_user_pa_id()/current_user_cooperativa_id(), em vez do vocabulário antigo gestor_pa/gestor_singular em profiles.role. O commit b5b924a58 'fix: escopo gerencial usa o papel real e o vinculo de PA (SIC-011) (#465)' confirma o fechamento, e src/services/sicoob/userService.ts:16-27 já traduz o vocabulário de tela (gestor_pa/gestor_singular) para os valores reais do enum app_role antes de gravar em user_roles.
