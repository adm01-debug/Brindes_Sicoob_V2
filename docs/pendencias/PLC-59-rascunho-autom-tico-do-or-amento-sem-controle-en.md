# PLC-59 — Rascunho automático do orçamento sem controle entre abas e sem limpeza no logout

- Origem: G. Lacunas de produto Sicoob registradas nas revisões de 24/09, 27/09 e 28/09 que seguem abertas (Planos de melhorias e correções)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: em computador compartilhado, rascunhos com dados de cliente ficam no navegador, e duas abas podem sobrescrever uma à outra.

## Estado real conferido

useAutoSave.ts (linha 205) detecta edição concorrente entre abas via evento 'storage' e usa navigator.locks (linhas 56-57) para serializar gravações, cancelando saves atrasados ao revalidar a revisão antes de escrever. sensitive-browser-data.ts limpa chaves 'autosave_*' no logout, chamado em AuthContext.tsx:149 (fixes #597 e #676, ambos após o doc original #388).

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): Detecção de edição concorrente entre abas: src/hooks/useAutoSave.ts:205 usa addEventListener('storage', ...) e linhas 56-57 usam navigator.locks.request para serializar gravações; documentado em docs/execucao/controle-concorrencia-autosave-2026-10-29.md. Limpeza no logout: src/lib/auth/sensitive-browser-data.ts (prefixo 'autosave_' na linha 39, clearSensitiveBrowserData remove por prefixo) chamado em src/contexts/AuthContext.tsx:149 no logout; commits ecc70ad63 (#597) e 7d1814904 (#676), ambos depois da criação do doc (9bcfb62af, #388).
